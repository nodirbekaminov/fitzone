import express from 'express';
import cors from 'cors';
import path from 'path';
import cookieParser from 'cookie-parser';
import router from './router';
import routerAdmin from './router-admin';
import morgan from 'morgan';
import { MORGAN_FORMAT } from './libs/config';
import session from 'express-session';
import ConnectMongoDB from 'connect-mongodb-session';
import { T } from './libs/types/common';

const MongoDBStore = ConnectMongoDB(session);
const store = new MongoDBStore({
  uri: String(process.env.MONGO_URL),
  collection: 'sessions',
});

/**  1. ENTERANCE **/
const app = express();
const spaOrigins = (process.env.SPA_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const spaCors = cors({
  credentials: true,
  origin: (origin, callback) => {
    callback(null, !origin || spaOrigins.includes(origin));
  },
});

app.use(express.static(path.join(__dirname, 'public'))); // Public Folder
app.use('/uploads', express.static('./uploads')); // Uploads Folder
app.use(express.urlencoded({ extended: true })); // Traditional API
app.use(express.json()); // Rest API
app.use('/member', spaCors);
app.use('/product', spaCors);
app.use('/order', spaCors);
app.use(cookieParser());
app.use(morgan(MORGAN_FORMAT));

/**  2. SESSIONS **/ // Authentication & Authorization => Tamg'a

app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    cookie: {
      maxAge: 1000 * 3600 * 3, // 1 week
    },
    store: store,
    resave: true, // 10:30 auth = > 13:30
    saveUninitialized: true,
  })
);

app.use(function (req, res, next) {
  const sessionInstance = req.session as T;
  res.locals.member = sessionInstance.member;
  next();
});

/**  3. VIEWS    **/
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

/**  4. ROUTERS **/
// BSSR: EJS

// BSSR: EJS
app.use('/admin', routerAdmin);
app.use('/', router); // SPA: REACT

export default app;
