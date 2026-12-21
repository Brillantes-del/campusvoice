import cors from 'cors';
import express from 'express';

const app = express();
const port = process.env.PORT || 3001;
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: clientOrigin }));
app.use(express.json({ limit: '10kb' }));

app.listen(port, () => {
  console.log(`CampusVoice API server is listening on port ${port}.`);
});
