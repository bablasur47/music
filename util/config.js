function parseNodes() {
  const raw = process.env.LAVALINK_NODES;
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw.split(';').map(s => {
        const [host, port, password, secure] = s.trim().split(',');
        return { host, port: parseInt(port, 10) || 13592, password: password || 'youshallnotpass', secure: secure === 'true' };
      });
    }
  }
  return [
    {
      host: process.env.LAVALINK_HOST || 'lavalink.jirayu.net',
      password: process.env.LAVALINK_PASSWORD || 'youshallnotpass',
      port: parseInt(process.env.LAVALINK_PORT || '13592', 10),
      secure: process.env.LAVALINK_SECURE === 'true',
    },
    {
      host: process.env.LAVALINK_HOST_2 || 'lava-v4.ahmasa.com',
      password: process.env.LAVALINK_PASSWORD_2 || 'youshallnotpass',
      port: parseInt(process.env.LAVALINK_PORT_2 || '13592', 10),
      secure: process.env.LAVALINK_SECURE_2 === 'true',
    },
  ];
}

const config = {
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  ownerId: process.env.OWNER_ID,
  initialPrefix: process.env.INITIAL_PREFIX || ';',
  webhookUrl: process.env.WEBHOOK_URL,
  dashboardUrl: process.env.DASHBOARD_URL || 'http://localhost:3000',
  defaultVolume: parseInt(process.env.DEFAULT_VOLUME || '60', 10),
  lavalink: parseNodes(),
};

export default config;
