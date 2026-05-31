#!/bin/sh
# Initialize the MQTT password file with the default admin user if it doesn't exist
PASSWORD_FILE="/mosquitto/config/passwords/password.txt"

if [ ! -f "$PASSWORD_FILE" ]; then
  echo "Initializing MQTT password file with default admin user..."
  cp /mosquitto/config/seed-password.txt "$PASSWORD_FILE"
  chmod 644 "$PASSWORD_FILE"
fi

exec /usr/sbin/mosquitto -c /mosquitto/config/mosquitto.conf
