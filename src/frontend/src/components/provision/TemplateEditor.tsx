'use client';

import { useState, useEffect } from 'react';
import {
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Alert,
  Typography,
  Chip,
  Stack,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import Editor from '@monaco-editor/react';

interface TemplateEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: { name: string; templateXml: string; variables: Record<string, string> }) => void;
  initialData?: {
    name: string;
    templateXml: string;
    variables: Record<string, string>;
  };
  loading?: boolean;
}

const DEFAULT_TALKKONNECT_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<document type="talkkonnect/xml">
  <accounts>
    <account name="{{DEVICE_NAME}}" default="true">
      <serverandport>{{SERVER_ADDRESS}}:{{SERVER_PORT}}</serverandport>
      <username>{{USERNAME}}</username>
      <password>{{PASSWORD}}</password>
      <insecure>true</insecure>
      <register>true</register>
      <certificate/>
      <channel>{{CHANNEL}}</channel>
      <ident>{{IDENT}}</ident>
      <tokens enabled="false">
        <token/>
      </tokens>
      <voicetargets>
        <id value="0">
          <channels>
            <channel>
              <name>{{CHANNEL}}</name>
              <recursive>true</recursive>
              <links>true</links>
              <group>"all"</group>
            </channel>
          </channels>
        </id>
      </voicetargets>
    </account>
  </accounts>
  <global>
    <software>
      <settings>
        <singleinstance>true</singleinstance>
        <outputdevice>Speaker</outputdevice>
        <outputdeviceshort>Speaker</outputdeviceshort>
        <outputvolcontroldevice>Speaker</outputvolcontroldevice>
        <outputmutecontroldevice>Speaker</outputmutecontroldevice>
        <inputdevice>Mic</inputdevice>
        <logfilenameandpath>/var/log/talkkonnect.log</logfilenameandpath>
        <logging>screenwithlineno</logging>
        <loglevel>debug</loglevel>
        <cancellablestream>true</cancellablestream>
        <streamonstart>false</streamonstart>
        <simplexwithmute>true</simplexwithmute>
        <txcounter>false</txcounter>
        <nextserverindex>0</nextserverindex>
        <txlockout>true</txlockout>
      </settings>
      <autoprovisioning enabled="false">
        <tkid>{{IDENT}}</tkid>
        <url/>
        <savefilepath>/home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect</savefilepath>
        <savefilename>talkkonnect.xml</savefilename>
      </autoprovisioning>
      <beacon enabled="false">
        <beacontimersecs>10</beacontimersecs>
        <beaconfileandpath/>
        <volume>10</volume>
      </beacon>
      <tts enabled="true">
        <volumelevel>10</volumelevel>
        <language>en</language>
      </tts>
      <smtp enabled="false">
        <username/>
        <password/>
        <receiver/>
        <subject>Talkkonnect Alert</subject>
        <message>Hello From Talkkonnect</message>
        <gpsdatetime>true</gpsdatetime>
        <gpslatlong>true</gpslatlong>
        <googlemapsurl>true</googlemapsurl>
      </smtp>
      <sounds>
        <sound event="joinedchannel" file="/home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/soundfiles/events/appear.wav" volume="10" blocking="false" enabled="true"/>
        <sound event="leftchannel" file="/home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/soundfiles/events/left.wav" volume="30" blocking="false" enabled="true"/>
        <sound event="message" file="/home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/soundfiles/events/message.wav" volume="10" blocking="true" enabled="true"/>
        <sound event="rogerbeep" file="/home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/soundfiles/rogerbeeps/Waterdrop.wav" volume="50" blocking="false" enabled="true"/>
      </sounds>
      <remotecontrol>
        <http listenport="8080" enabled="true">
          <command action="displaymenu" funcparamname="" message="Display Menu" enabled="true"/>
          <command action="channelup" funcparamname="" message="Channel Up" enabled="true"/>
          <command action="channeldown" funcparamname="" message="Channel Down" enabled="true"/>
          <command action="mute-toggle" funcparamname="toggle" message="Mute-Toggle" enabled="true"/>
          <command action="mute" funcparamname="mute" message="Mute" enabled="true"/>
          <command action="unmute" funcparamname="unmute" message="Unmute" enabled="true"/>
          <command action="volumerxup" funcparamname="" message="Volume Up" enabled="true"/>
          <command action="volumerxdown" funcparamname="" message="Volume Down" enabled="true"/>
          <command action="starttransmitting" funcparamname="" message="Start Transmitting" enabled="true"/>
          <command action="stoptransmitting" funcparamname="" message="Stop Transmitting" enabled="true"/>
          <command action="listonlineusers" funcparamname="" message="List Users" enabled="true"/>
          <command action="listserverchannels" funcparamname="" message="List Channels" enabled="true"/>
          <command action="connnextserver" funcparamname="" message="Next Server" enabled="true"/>
          <command action="previousserver" funcparamname="" message="Previous Server" enabled="true"/>
        </http>
        <mqtt enabled="true">
          <settings>
            <mqttsubtopic>{{MQTT_TOPIC}}</mqttsubtopic>
            <mqttpubtopic>{{MQTT_TOPIC}}</mqttpubtopic>
            <mqttbroker>tcp://{{MQTT_BROKER}}</mqttbroker>
            <mqttpassword>{{MQTT_PASSWORD}}</mqttpassword>
            <mqttuser>{{MQTT_USER}}</mqttuser>
            <mqttid>{{IDENT}}</mqttid>
            <cleansess>false</cleansess>
            <qos>0</qos>
            <num>1</num>
            <payload/>
            <action>sub</action>
            <store/>
          </settings>
          <commands>
            <command action="displaymenu" message="Display Menu" enabled="true"/>
            <command action="channelup" message="Channel Up" enabled="true"/>
            <command action="channeldown" message="Channel Down" enabled="true"/>
            <command action="muteunmute" message="Mute-Toggle" enabled="true"/>
            <command action="starttransmitting" message="Start Transmitting" enabled="true"/>
            <command action="stoptransmitting" message="Stop Transmitting" enabled="true"/>
            <command action="listonlineusers" message="List Users" enabled="true"/>
            <command action="connnextserver" message="Next Server" enabled="true"/>
            <command action="previousserver" message="Previous Server" enabled="true"/>
          </commands>
        </mqtt>
      </remotecontrol>
    </software>
    <hardware targetboard="rpi">
      <ledstripenabled>true</ledstripenabled>
      <voiceactivitytimermsecs>200</voiceactivitytimermsecs>
      <io>
        <pins>
          <pin direction="output" device="led/relay" name="voiceactivity" pinno="5" type="gpio" chipid="0" enabled="true"/>
          <pin direction="output" device="led/relay" name="participants" pinno="6" type="gpio" chipid="0" enabled="true"/>
          <pin direction="output" device="led/relay" name="transmit" pinno="22" type="gpio" chipid="0" enabled="true"/>
          <pin direction="output" device="led/relay" name="online" pinno="13" type="gpio" chipid="0" enabled="true"/>
          <pin direction="output" device="led/relay" name="heartbeat" pinno="26" type="gpio" chipid="0" enabled="true"/>
          <pin direction="input" device="pushbutton" name="txptt" pinno="17" type="gpio" chipid="0" enabled="false"/>
          <pin direction="input" device="rotaryencoder" name="rotarya" pinno="17" type="gpio" chipid="0" enabled="true"/>
          <pin direction="input" device="rotaryencoder" name="rotaryb" pinno="18" type="gpio" chipid="0" enabled="true"/>
          <pin direction="input" device="rotaryencoder" name="rotarybutton" pinno="27" type="gpio" chipid="0" enabled="true"/>
          <pin direction="input" device="pushbutton" name="nextserver" pinno="23" type="gpio" chipid="0" enabled="true"/>
        </pins>
      </io>
      <heartbeat enabled="true">
        <periodmsecs>3000</periodmsecs>
        <ledonmsecs>1000</ledonmsecs>
        <ledoffmsecs>1010</ledoffmsecs>
      </heartbeat>
      <oled enabled="true">
        <oledinterfacetype>i2c</oledinterfacetype>
        <oleddisplayrows>9</oleddisplayrows>
        <oleddisplaycolumns>20</oleddisplaycolumns>
        <oleddefaulti2cbus>1</oleddefaulti2cbus>
        <oleddefaulti2caddress>60</oleddefaulti2caddress>
        <oledscreenwidth>128</oledscreenwidth>
        <oledscreenheight>63</oledscreenheight>
      </oled>
      <gps enabled="true">
        <port>/dev/ttyACM0</port>
        <baud>115200</baud>
        <stopbits>1</stopbits>
        <databits>8</databits>
        <rx>true</rx>
      </gps>
      <traccar enabled="true">
        <track>true</track>
        <clientid>{{TRACCAR_CLIENT_ID}}</clientid>
        <devicescreenenabled>true</devicescreenenabled>
        <protocol name="osmand">
          <osmand port="{{TRACCAR_PORT}}">
            <serverurl>{{TRACCAR_URL}}</serverurl>
          </osmand>
        </protocol>
      </traccar>
      <usbkeyboard enabled="true">
        <usbkeyboarddevpath>/dev/input/event0</usbkeyboarddevpath>
        <numlockscanid>69</numlockscanid>
      </usbkeyboard>
    </hardware>
  </global>
</document>`;

const AVAILABLE_VARIABLES = [
  'DEVICE_NAME',
  'SERVER_ADDRESS',
  'SERVER_PORT',
  'USERNAME',
  'PASSWORD',
  'CHANNEL',
  'IDENT',
  'MQTT_BROKER',
  'MQTT_TOPIC',
  'MQTT_USER',
  'MQTT_PASSWORD',
  'TRACCAR_URL',
  'TRACCAR_PORT',
  'TRACCAR_CLIENT_ID',
];

export function TemplateEditor({ open, onClose, onSave, initialData, loading }: TemplateEditorProps) {
  const [name, setName] = useState(initialData?.name || '');
  const [templateXml, setTemplateXml] = useState(initialData?.templateXml || DEFAULT_TALKKONNECT_XML);
  const [variables, setVariables] = useState<Record<string, string>>(initialData?.variables || {});
  const [varKey, setVarKey] = useState('');
  const [varValue, setVarValue] = useState('');
  const [xmlError, setXmlError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setTemplateXml(initialData.templateXml);
      setVariables(initialData.variables);
    } else {
      setName('');
      setTemplateXml(DEFAULT_TALKKONNECT_XML);
      setVariables({});
    }
    setXmlError(null);
  }, [initialData, open]);

  const handleValidateXml = async () => {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(templateXml, 'application/xml');
      const parseError = doc.querySelector('parsererror');
      if (parseError) {
        setXmlError(parseError.textContent || 'Invalid XML');
      } else {
        setXmlError(null);
      }
    } catch {
      setXmlError('Failed to parse XML');
    }
  };

  const handleAddVariable = () => {
    if (varKey.trim()) {
      setVariables((prev) => ({ ...prev, [varKey.trim()]: varValue }));
      setVarKey('');
      setVarValue('');
    }
  };

  const handleRemoveVariable = (key: string) => {
    setVariables((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleInsertVariable = (variable: string) => {
    setTemplateXml((prev) => prev + `{{${variable}}}`);
  };

  const handleSave = () => {
    if (!name.trim() || !templateXml.trim()) return;
    onSave({ name: name.trim(), templateXml, variables });
  };

  return (
    <ResponsiveDialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>{initialData ? 'Edit Template' : 'Create Template'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField
            label="Template Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            size="small"
            fullWidth
            required
          />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
              Available Variables (click to insert):
            </Typography>
            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
              {AVAILABLE_VARIABLES.map((v) => (
                <Chip
                  key={v}
                  label={`{{${v}}}`}
                  size="small"
                  variant="outlined"
                  onClick={() => handleInsertVariable(v)}
                  sx={{ cursor: 'pointer', fontSize: '0.7rem' }}
                />
              ))}
            </Stack>
          </Box>

          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
            <Editor
              height="450px"
              defaultLanguage="xml"
              value={templateXml}
              onChange={(value) => setTemplateXml(value || '')}
              theme="vs-dark"
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                wordWrap: 'on',
              }}
            />
          </Box>

          {xmlError && <Alert severity="error" onClose={() => setXmlError(null)}>{xmlError}</Alert>}
          {xmlError === null && templateXml.length > 10 && (
            <Alert severity="success" sx={{ py: 0 }}>XML is valid</Alert>
          )}

          <Button variant="outlined" size="small" onClick={handleValidateXml} sx={{ alignSelf: 'flex-start' }}>
            Validate XML
          </Button>

          <Typography variant="subtitle2">Default Variables</Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
            <TextField
              label="Key"
              value={varKey}
              onChange={(e) => setVarKey(e.target.value)}
              size="small"
              sx={{ flex: 1 }}
            />
            <TextField
              label="Default Value"
              value={varValue}
              onChange={(e) => setVarValue(e.target.value)}
              size="small"
              sx={{ flex: 1 }}
            />
            <Button variant="outlined" size="small" onClick={handleAddVariable} disabled={!varKey.trim()}>
              Add
            </Button>
          </Box>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {Object.entries(variables).map(([key, val]) => (
              <Chip
                key={key}
                label={`${key}=${val}`}
                size="small"
                onDelete={() => handleRemoveVariable(key)}
              />
            ))}
          </Stack>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={!name.trim() || !templateXml.trim() || loading}
        >
          {loading ? 'Saving...' : 'Save'}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
