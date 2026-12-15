import 'dotenv/config';

import mongoose from 'mongoose';
import app from './app';

mongoose
  .connect(process.env.MONGO_URL as string, {})
  .then(() => {
    console.log('MongoDB connection succeed!');

    const PORT = process.env.PORT ?? 7007;

    app.listen(PORT, () => {
      console.info(`The server is running successfully on port: ${PORT}`);
      console.info(`Admin project on http://localhost:${PORT}/admin`);
    });
  })
  .catch((err) => {
    console.log('Error on connection MongoDB', err);
  });
