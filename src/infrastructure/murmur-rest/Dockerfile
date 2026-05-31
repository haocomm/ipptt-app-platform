FROM alfg/murmur-rest:latest

# Replace old Murmur.ice with Mumble v1.5 MumbleServer.ice
COPY MumbleServer.ice /opt/murmur-rest/MumbleServer.ice

# Patch __init__.py:
# 1. Load MumbleServer.ice instead of Murmur.ice
# 2. Import MumbleServer as Murmur (backward compat with api.py references)
# 3. Use uncheckedCast (checkedCast fails due to namespace mismatch)
# 4. Always set ICE secret (even if empty)
RUN sed -i "s|settings.SLICE_FILE)|'MumbleServer.ice')|" /opt/murmur-rest/app/__init__.py && \
    sed -i "s|import Murmur|import MumbleServer as Murmur|" /opt/murmur-rest/app/__init__.py && \
    sed -i 's|Murmur.MetaPrx.checkedCast(proxy)|Murmur.MetaPrx.uncheckedCast(proxy)|' /opt/murmur-rest/app/__init__.py && \
    sed -i "s|if secret != '':|if True:|" /opt/murmur-rest/app/__init__.py && \
    sed -i "s|import Murmur|import MumbleServer as Murmur|" /opt/murmur-rest/app/api.py
