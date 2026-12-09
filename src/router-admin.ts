import express from 'express';
const routerAdmin = express.Router();

/*  Member Controller */

routerAdmin.get('/', restaurantController.goHome);
