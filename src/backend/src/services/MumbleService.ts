import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import { User } from '../models/User';
import { Channel } from '../models/Channel';
import { Device } from '../models/Device';

/**
 * MumbleService communicates with the Mumble server through murmur-rest
 * (alfg/murmur-rest), an ICE-to-REST bridge for Murmur/MumbleServer.
 *
 * Supports multi-server management — all methods accept an optional serverId
 * parameter (defaults to 1).
 */

export interface VirtualServer {
  id: number;
  name: string;
  host: string;
  port: number;
  running: boolean;
  users: number;
  maxUsers: number;
  channels: number;
  uptime: number;
  uptimeHuman: string;
}

interface MumbleServerStatus {
  uptime: number;
  version: string;
  usersOnline: number;
  maxUsers: number;
  serversOnline: number;
  registeredUsers: number;
  totalDevices: number;
}

interface MumbleServerConfig {
  maxUsers: number;
  bandwidth: number;
  welcomeMessage: string;
  port: number;
  password: string;
}

interface MumbleChannel {
  id: number;
  name: string;
  description: string;
  parentId: number;
  position: number;
  userCount: number;
}

interface MumbleUser {
  id: number;
  name: string;
  email: string;
  lastActive?: string;
}

interface MumbleOnlineUser {
  sessionId: number;
  userId: number;
  name: string;
  channel: number;
  muted: boolean;
  deafened: boolean;
  onlineSince: string;
}

class MumbleService {
  private client: AxiosInstance;
  private defaultServerId: number = 1;

  constructor() {
    const baseURL = process.env.MUMBLE_API_URL ||
      `http://${config.mumble.iceHost}:${config.mumble.icePort}`;

    this.client = axios.create({
      baseURL,
      timeout: 10_000,
    });
  }

  /** Helper: send form-urlencoded POST (murmur-rest expects form data) */
  private postForm(url: string, data: Record<string, string>) {
    return this.client.post(url, new URLSearchParams(data).toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
  }

  private sid(serverId?: number): number {
    return serverId ?? this.defaultServerId;
  }

  // ─── Startup Sync ───

  /**
   * Sync registered users from Mumble into MongoDB on startup.
   * This prevents data loss when MongoDB is reset but Mumble retains users.
   */
  async syncRegisteredUsers(): Promise<void> {
    try {
      const { data: servers } = await this.client.get('/servers/');
      const runningServers = (servers ?? []).filter((s: any) => s.running);

      for (const server of runningServers) {
        const { data: serverDetail } = await this.client.get(`/servers/${server.id}/`);
        const registered = serverDetail.registered_users;
        if (!registered || typeof registered !== 'object') continue;

        for (const [idStr, name] of Object.entries(registered)) {
          const mumbleId = Number(idStr);
          if (mumbleId === 0) continue; // Skip SuperUser
          await User.updateOne(
            { mumbleId, serverId: server.id },
            { $setOnInsert: { mumbleId, serverId: server.id, name: name as string, email: '' } },
            { upsert: true },
          );
        }
        logger.info(`Synced ${Object.keys(registered).length - 1} registered users for server ${server.id}`);
      }
    } catch (error) {
      logger.warn('Failed to sync registered users from Mumble', { error: (error as Error).message });
    }
  }

  // ─── Virtual Server Management ───

  async listServers(): Promise<VirtualServer[]> {
    const { data } = await this.client.get('/servers/');
    return (data ?? []).map((s: any) => ({
      id: s.id,
      name: s.name ?? `Server ${s.id}`,
      host: s.host ?? '0.0.0.0',
      port: s.port ?? 64738,
      running: s.running ?? false,
      users: s.users ?? 0,
      maxUsers: parseInt(s.maxusers ?? '100', 10),
      channels: s.channels ?? 0,
      uptime: s.uptime_seconds ?? 0,
      uptimeHuman: s.uptime ?? '0:00:00',
    }));
  }

  async createServer(params: {
    name?: string;
    port?: number;
    maxUsers?: number;
    password?: string;
    welcomeText?: string;
  }): Promise<VirtualServer> {
    const form: Record<string, string> = {};
    if (params.port) form.port = String(params.port);
    if (params.maxUsers) form.users = String(params.maxUsers);
    if (params.password) form.password = params.password;
    if (params.welcomeText) form.welcometext = params.welcomeText;
    if (params.name) form.registername = params.name;

    const { data } = await this.postForm('/servers/', form);

    return {
      id: data.id,
      name: data.name ?? params.name ?? `Server ${data.id}`,
      host: data.host ?? '0.0.0.0',
      port: data.port ?? params.port ?? 64738,
      running: data.running ?? true,
      users: data.user_count ?? 0,
      maxUsers: parseInt(data.maxusers ?? String(params.maxUsers ?? 100), 10),
      channels: 1,
      uptime: 0,
      uptimeHuman: '0:00:00',
    };
  }

  async getServer(serverId: number): Promise<any> {
    const { data } = await this.client.get(`/servers/${serverId}/`);
    return data;
  }

  async startServer(serverId: number): Promise<void> {
    await this.postForm(`/servers/${serverId}/start`, {});
  }

  async stopServer(serverId: number): Promise<void> {
    await this.postForm(`/servers/${serverId}/stop`, {});
  }

  async deleteServer(serverId: number): Promise<void> {
    // Must stop first, then delete
    try {
      await this.postForm(`/servers/${serverId}/stop`, {});
    } catch { /* may already be stopped */ }
    await this.client.delete(`/servers/${serverId}/`);
  }

  // ─── Server Status & Config ───

  async getServerStatus(): Promise<MumbleServerStatus> {
    try {
      const { data } = await this.client.get('/servers/');
      const servers = Array.isArray(data) ? data : [];
      const runningServers = servers.filter((s: any) => s.running);

      const [registeredUsers, totalDevices] = await Promise.all([
        User.countDocuments(),
        Device.countDocuments(),
      ]);

      // Aggregate across all running servers
      const usersOnline = runningServers.reduce((sum: number, s: any) => sum + (s.users ?? 0), 0);
      const maxUsers = runningServers.reduce((sum: number, s: any) => sum + parseInt(s.maxusers ?? '0', 10), 0);
      // Show the longest uptime among running servers
      const uptime = runningServers.reduce((max: number, s: any) => Math.max(max, s.uptime_seconds ?? 0), 0);

      return {
        uptime,
        version: runningServers[0]?.name ?? 'unknown',
        usersOnline,
        maxUsers,
        serversOnline: runningServers.length,
        registeredUsers,
        totalDevices,
      };
    } catch (error) {
      logger.warn('Mumble server unreachable, returning defaults', { error: (error as Error).message });
      const [registeredUsers, totalDevices] = await Promise.all([
        User.countDocuments(),
        Device.countDocuments(),
      ]);
      return { uptime: 0, version: 'offline', usersOnline: 0, maxUsers: 0, serversOnline: 0, registeredUsers, totalDevices };
    }
  }

  /** Get all online users across all running servers */
  async getOnlineUsers(): Promise<any[]> {
    try {
      const { data } = await this.client.get('/servers/');
      const servers = Array.isArray(data) ? data : [];
      const runningServers = servers.filter((s: any) => s.running);

      const allUsers: any[] = [];
      for (const server of runningServers) {
        try {
          const { data: usersData } = await this.client.get(`/servers/${server.id}/user`);
          const users = typeof usersData === 'object' && !Array.isArray(usersData)
            ? Object.values(usersData) : (usersData ?? []);

          // Fetch channels for this server to resolve channel IDs to names
          let channelMap = new Map<number, string>();
          try {
            const { data: channelsData } = await this.client.get(`/servers/${server.id}/channels`);
            const channels = typeof channelsData === 'object' && !Array.isArray(channelsData)
              ? Object.values(channelsData) : (channelsData ?? []);
            for (const ch of channels as any[]) {
              channelMap.set(ch.id, ch.name);
            }
          } catch {
            // channel fetch failed — users will show without channel names
          }

          for (const u of users as any[]) {
            allUsers.push({
              session: u.session,
              userid: u.userid ?? -1,
              name: u.name,
              channel: u.channel,
              channelName: channelMap.get(u.channel) ?? `Channel ${u.channel}`,
              mute: u.mute ?? false,
              selfMute: u.selfMute ?? false,
              deaf: u.deaf ?? false,
              selfDeaf: u.selfDeaf ?? false,
              suppress: u.suppress ?? false,
              onlineSecs: u.onlinesecs ?? 0,
              idleSecs: u.idlesecs ?? 0,
              os: u.os ?? '',
              version: u.release ?? '',
              serverId: server.id,
              serverName: server.name ?? `Server ${server.id}`,
            });
          }
        } catch {
          // skip server if API fails
        }
      }
      return allUsers;
    } catch (error) {
      logger.warn('Failed to get online users', { error: (error as Error).message });
      return [];
    }
  }

  /** Get full server tree: channels with online users in each */
  async getServerTree(serverId?: number): Promise<any> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.client.get(`/servers/${id}/`);
      const parseChannel = (node: any): any => ({
        id: node.c?.id ?? node.id ?? 0,
        name: node.c?.name ?? node.name ?? '',
        description: node.c?.description ?? node.description ?? '',
        parent: node.c?.parent ?? node.parent ?? -1,
        users: (node.users ?? []).map((u: any) => ({
          session: u.session,
          userid: u.userid,
          name: u.name,
          channel: u.channel,
          mute: u.mute || u.selfMute,
          deaf: u.deaf || u.selfDeaf,
          onlineSecs: u.onlinesecs ?? 0,
          idleSecs: u.idlesecs ?? 0,
          os: u.os ?? '',
          version: u.release ?? '',
        })),
        children: (node.children ?? []).map(parseChannel),
      });

      const rootChannel = {
        id: data.parent_channel?.id ?? 0,
        name: data.parent_channel?.name ?? 'Root',
        description: data.parent_channel?.description ?? '',
        parent: -1,
        users: (data.users ?? []).map((u: any) => ({
          session: u.session, userid: u.userid, name: u.name, channel: u.channel,
          mute: u.mute || u.selfMute, deaf: u.deaf || u.selfDeaf,
          onlineSecs: u.onlinesecs ?? 0, idleSecs: u.idlesecs ?? 0,
          os: u.os ?? '', version: u.release ?? '',
        })),
        children: (data.sub_channels ?? []).map(parseChannel),
      };

      return {
        server: {
          id: data.id ?? id,
          name: data.name,
          uptime: data.uptime,
          userCount: data.user_count ?? 0,
          maxUsers: parseInt(data.maxusers ?? '100', 10),
        },
        tree: rootChannel,
      };
    } catch (error) {
      logger.warn('Failed to get server tree', { error: (error as Error).message });
      const dbChannels = await Channel.find().lean();
      return {
        server: { id, name: 'IPPTT Server', uptime: 0, userCount: 0, maxUsers: 100 },
        tree: {
          id: 0, name: 'Root', description: '', parent: -1, users: [],
          children: dbChannels.map(ch => ({
            id: ch.mumbleId, name: ch.name, description: ch.description ?? '',
            parent: 0, users: [], children: [],
          })),
        },
      };
    }
  }

  async getServerConfig(serverId?: number): Promise<MumbleServerConfig> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.client.get(`/servers/${id}/conf`);
      return {
        maxUsers: parseInt(data.users ?? '100', 10),
        bandwidth: parseInt(data.bandwidth ?? '72000', 10),
        welcomeMessage: data.welcometext ?? '',
        port: parseInt(data.port ?? '64738', 10),
        password: data.password ?? '',
      };
    } catch (error) {
      logger.warn('Failed to get Mumble config', { error: (error as Error).message });
      return { maxUsers: 100, bandwidth: 72000, welcomeMessage: '', port: 64738, password: '' };
    }
  }

  async setServerConfig(cfg: Partial<MumbleServerConfig>, serverId?: number): Promise<MumbleServerConfig> {
    const id = this.sid(serverId);
    try {
      const updates: Record<string, string> = {};
      if (cfg.maxUsers !== undefined) updates.users = String(cfg.maxUsers);
      if (cfg.bandwidth !== undefined) updates.bandwidth = String(cfg.bandwidth);
      if (cfg.welcomeMessage !== undefined) updates.welcometext = cfg.welcomeMessage;
      if (cfg.password !== undefined) updates.password = cfg.password;

      for (const [key, value] of Object.entries(updates)) {
        await this.postForm(`/servers/${id}/conf`, { key, value });
      }
    } catch (error) {
      logger.error('Failed to set Mumble config', { error: (error as Error).message });
      throw new Error('Failed to update Mumble server configuration');
    }
    return this.getServerConfig(id);
  }

  // ─── Channels ───

  async getChannels(serverId?: number): Promise<MumbleChannel[]> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.client.get(`/servers/${id}/channels`);
      const entries = typeof data === 'object' && !Array.isArray(data) ? Object.values(data) : (data ?? []);
      return (entries as any[]).map((ch: any) => ({
        id: ch.id,
        name: ch.name,
        description: ch.description ?? '',
        parentId: ch.parent ?? -1,
        position: ch.position ?? 0,
        userCount: ch.users?.length ?? 0,
      }));
    } catch (error) {
      logger.warn('Failed to get Mumble channels, falling back to DB', { error: (error as Error).message });
      const dbChannels = await Channel.find().lean();
      return dbChannels.map((ch) => ({
        id: ch.mumbleId, name: ch.name, description: ch.description ?? '',
        parentId: -1, position: ch.position ?? 0, userCount: 0,
      }));
    }
  }

  async getChannel(channelId: number, serverId?: number): Promise<MumbleChannel | null> {
    const id = this.sid(serverId);
    try {
      const { data: ch } = await this.client.get(`/servers/${id}/channels/${channelId}`);
      return {
        id: ch.id, name: ch.name, description: ch.description ?? '',
        parentId: ch.parent ?? -1, position: ch.position ?? 0, userCount: ch.users?.length ?? 0,
      };
    } catch {
      const dbCh = await Channel.findOne({ mumbleId: channelId }).lean();
      if (!dbCh) return null;
      return { id: dbCh.mumbleId, name: dbCh.name, description: dbCh.description ?? '', parentId: -1, position: dbCh.position ?? 0, userCount: 0 };
    }
  }

  async createChannel(params: { name: string; description?: string; parentId?: number }, serverId?: number): Promise<MumbleChannel> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.postForm(`/servers/${id}/channels`, {
        name: params.name,
        parent: String(params.parentId ?? 0),
      });
      return {
        id: data.id, name: data.name, description: data.description ?? '',
        parentId: data.parent ?? 0, position: data.position ?? 0, userCount: 0,
      };
    } catch (error) {
      logger.warn('Mumble API unavailable, saving channel to DB only', { error: (error as Error).message });
      const lastChannel = await Channel.findOne().sort({ mumbleId: -1 }).lean();
      const nextId = (lastChannel?.mumbleId ?? 0) + 1;
      await Channel.create({ mumbleId: nextId, name: params.name, description: params.description ?? '', position: 0 });
      return { id: nextId, name: params.name, description: params.description ?? '', parentId: params.parentId ?? 0, position: 0, userCount: 0 };
    }
  }

  async updateChannel(channelId: number, params: { name?: string; description?: string; position?: number }, serverId?: number): Promise<MumbleChannel> {
    await Channel.findOneAndUpdate({ mumbleId: channelId }, {
      ...(params.name && { name: params.name }),
      ...(params.description !== undefined && { description: params.description }),
      ...(params.position !== undefined && { position: params.position }),
    });
    const dbCh = await Channel.findOne({ mumbleId: channelId }).lean();
    if (!dbCh) throw new Error('Channel not found');
    return { id: dbCh.mumbleId, name: dbCh.name, description: dbCh.description ?? '', parentId: -1, position: dbCh.position ?? 0, userCount: 0 };
  }

  async deleteChannel(channelId: number, serverId?: number): Promise<void> {
    const id = this.sid(serverId);
    try {
      await this.client.delete(`/servers/${id}/channels/${channelId}`);
    } catch (error) {
      logger.warn('Mumble API unavailable, removing channel from DB only', { error: (error as Error).message });
    }
    await Channel.deleteOne({ mumbleId: channelId });
  }

  // ─── Users ───

  async getRegisteredUsers(serverId?: number): Promise<MumbleUser[]> {
    const id = this.sid(serverId);
    // murmur-rest GET /servers/{id}/user returns online sessions, not registered users.
    // Use MongoDB as the source of truth for registered users.
    const dbUsers = await User.find({ serverId: id }).lean();
    return dbUsers.map((u) => ({ id: u.mumbleId ?? 0, name: u.name, email: u.email ?? '' }));
  }

  async getUser(userId: number, serverId?: number): Promise<MumbleUser | null> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.client.get(`/servers/${id}/user/${userId}`);
      return { id: data.user_id ?? userId, name: data.username ?? data.UserName ?? '', email: '' };
    } catch {
      const dbUser = await User.findOne({ mumbleId: userId, serverId: id }).lean();
      if (!dbUser) return null;
      return { id: dbUser.mumbleId ?? 0, name: dbUser.name, email: dbUser.email ?? '' };
    }
  }

  async registerUser(params: { name: string; email?: string; password?: string }, serverId?: number): Promise<MumbleUser> {
    const id = this.sid(serverId);
    try {
      const { data } = await this.postForm(`/servers/${id}/user`, {
        username: params.name,
        password: params.password ?? '',
      });
      const user: MumbleUser = { id: data.user_id, name: data.username, email: params.email ?? '' };
      await User.create({ mumbleId: user.id, serverId: id, name: user.name, email: user.email });
      return user;
    } catch (error) {
      logger.warn('Mumble API unavailable, saving user to DB only', { error: (error as Error).message });
      const lastUser = await User.findOne({ serverId: id }).sort({ mumbleId: -1 }).lean();
      const nextId = (lastUser?.mumbleId ?? 0) + 1;
      await User.create({ mumbleId: nextId, serverId: id, name: params.name, email: params.email ?? '' });
      return { id: nextId, name: params.name, email: params.email ?? '' };
    }
  }

  async updateUser(userId: number, params: { name?: string; email?: string }, serverId?: number): Promise<MumbleUser> {
    const id = this.sid(serverId);
    try {
      await this.postForm(`/servers/${id}/user/${userId}/update`, { username: params.name ?? '' });
    } catch (error) {
      logger.warn('Mumble API unavailable, updating user in DB only', { error: (error as Error).message });
    }
    await User.findOneAndUpdate({ mumbleId: userId, serverId: id }, {
      ...(params.name && { name: params.name }),
      ...(params.email !== undefined && { email: params.email }),
    });
    const dbUser = await User.findOne({ mumbleId: userId, serverId: id }).lean();
    if (!dbUser) throw new Error('User not found');
    return { id: dbUser.mumbleId ?? userId, name: dbUser.name, email: dbUser.email ?? '' };
  }

  async unregisterUser(userId: number, serverId?: number): Promise<void> {
    const id = this.sid(serverId);
    try {
      await this.client.delete(`/servers/${id}/user/${userId}`);
    } catch (error) {
      logger.warn('Mumble API unavailable, removing user from DB only', { error: (error as Error).message });
    }
    await User.deleteOne({ mumbleId: userId, serverId: id });
  }

  // ─── Session Management ───

  async kickUser(sessionId: number, reason: string = '', serverId?: number): Promise<void> {
    const id = this.sid(serverId);
    await this.postForm(`/servers/${id}/kickuser`, { usersession: String(sessionId), reason });
  }

  async muteUser(sessionId: number, serverId?: number): Promise<void> {
    const id = this.sid(serverId);
    await this.postForm(`/servers/${id}/user/${sessionId}/mute`, {});
  }

  async unmuteUser(sessionId: number, serverId?: number): Promise<void> {
    const id = this.sid(serverId);
    await this.postForm(`/servers/${id}/user/${sessionId}/unmute`, {});
  }
}

export const mumbleService = new MumbleService();
