import express from 'express';
import path from 'path';
import router from './router';
import routerAdmin from './router-admin';
import morgan from 'morgan';
import { MORGAN_FORMAT } from './libs/config';

/**  1. ENTERANCE **/
const app = express();
app.use(express.static(path.join(__dirname, 'public'))); // Public Folder
app.use('/uploads', express.static('./uploads')); // Uploads Folder
app.use(express.urlencoded({ extended: true })); // Traditional API
app.use(express.json()); // Rest API
app.use(morgan(MORGAN_FORMAT));

/**  2. SESSIONS **/ // Authentication & Authorization => Tamg'a

/**  3. VIEWS    **/
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

/**  4. ROUTERS **/
// BSSR: EJS

// BSSR: EJS
app.use('/admin', routerAdmin);
app.use('/', router); // SPA: REACT

export default app;
