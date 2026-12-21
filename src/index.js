import { startServer } from './server.js';
import { startBot } from './bot.js';
import { startMonitor } from './monitor.js';
import { config } from './config.js';

if (config.adminPassword === 'admin' || config.adminPassword === 'ozgartiring') {
  console.warn('⚠️  ADMIN_PASSWORD o\'zgartirilmagan. .env faylida o\'rnating.');
}
startServer();
startMonitor();
startBot().catch((e) => console.error('Bot xatosi:', e.message));
