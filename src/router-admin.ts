import express from 'express';
const routerAdmin = express.Router();
import adminController from './controllers/admin.controller';

/*  Member Controller */

routerAdmin.get('/', adminController.goHome);
