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

// MongoDB Session Store
const MongoDBStore = ConnectMongoDB(session);

const store = new MongoDBStore({
  uri: String(process.env.MONGO_URL),
  collection: 'sessions',
});

/** 1. ENTRANCE **/

const app = express();

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static('./uploads'));

// Body parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// CORS configuration for React SPA
app.use(
  cors({
    credentials: true,
    origin: true,
  })
);

// Middlewares
app.use(cookieParser());
app.use(morgan(MORGAN_FORMAT));

/** 2. SESSIONS **/

app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    cookie: {
      maxAge: 1000 * 3600 * 6, // 6 hours
    },
    store: store,
    resave: true,
    saveUninitialized: true,
  })
);

// Current member session
app.use(function (req, res, next) {
  const sessionInstance = req.session as T;
  res.locals.member = sessionInstance.member;
  next();
});

/** 3. VIEWS **/

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

/** 4. ROUTERS **/

// SSR: EJS Admin Panel
app.use('/admin', routerAdmin);

// SSR + REST API
app.use('/', router);

export default app;
