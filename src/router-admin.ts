import express from 'express';
const routerAdmin = express.Router();
import adminController from './controllers/admin.controller';
import productController from './controllers/product.controller';

/*  Member Controller */

routerAdmin.get('/', adminController.goHome);
routerAdmin
  .get('/login', adminController.getLogin)
  .post('/login', adminController.processLogin);
routerAdmin
  .get('/signup', adminController.getSignup)
  .post('/signup', adminController.processSignup);
routerAdmin.get('/logout', adminController.logout);
routerAdmin.get('/check-me', adminController.checkAuthSession);

/*  PRODUCT */
routerAdmin.get('/product/all', productController.getAllProducts);
routerAdmin.post('/product/create', productController.createNewProduct);
routerAdmin.post('/product/:id', productController.updateChosenProduct);

routerAdmin.get(
  '/product/all',
  adminController.verifyRestaurant,
  productController.getAllProducts
);
routerAdmin.post(
  '/product/create',
  adminController.verifyRestaurant,
  productController.createNewProduct
);
routerAdmin.post(
  '/product/:id',
  adminController.verifyRestaurant,
  productController.updateChosenProduct
);

/*  USER */

export default routerAdmin;
