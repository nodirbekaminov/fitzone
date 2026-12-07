import express from 'express';
import path from 'path';

/**  1. ENTERANCE **/
const app = express();
app.use(express.static(path.join(__dirname, 'public'))); // Public Folder
app.use('/uploads', express.static('./uploads')); // Uploads Folder
app.use(express.urlencoded({ extended: true })); // Traditional API
app.use(express.json()); // Rest API

/**  2. SESSIONS **/ // Authentication & Authorization => Tamg'a

/**  3. VIEWS    **/
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

/**  4. ROUTERS **/
// BSSR: EJS

export default app;
