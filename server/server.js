import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const app = createApp();
const port = Number(process.env.PORT) || 3001;

app.listen(port, () => {
  console.log(`CampusVoice API server is listening on port ${port}.`);
});
