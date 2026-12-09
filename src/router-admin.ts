import express from 'express';
const routerAdmin = express.Router();
import adminController from './controllers/admin.controller';

/*  Member Controller */

routerAdmin.get('/', adminController.goHome);
routerAdmin
  .get('/login', adminController.getLogin)
  .post('/login', adminController.processLogin);
routerAdmin
  .get('/signup', adminController.getSignup)
  .post('/signup', adminController.processSignup);

/*  PRODUCT */

/*  USER */

export default routerAdmin;
