import express from 'express';
const routerAdmin = express.Router();
import adminController from './controllers/admin.controller';
import productController from './controllers/product.controller';
import makeUploader from './libs/utils/uploader';

/*  Member Controller */

routerAdmin.get('/', adminController.goHome);
routerAdmin
  .get('/login', adminController.getLogin)
  .post('/login', adminController.processLogin);
routerAdmin
  .get('/signup', adminController.getSignup)
  .post(
    '/signup',
    makeUploader('members').single('memberImage'),
    adminController.processSignup
  );
routerAdmin.get('/logout', adminController.logout);
routerAdmin.get('/check-me', adminController.checkAuthSession);
routerAdmin.get(
  '/profile',
  adminController.verifyRestaurant,
  adminController.getAdminProfile
);
routerAdmin.post(
  '/profile/edit',
  adminController.verifyRestaurant,
  makeUploader('members').single('memberImage'),
  adminController.updateAdminProfile
);

/*  PRODUCT */
routerAdmin.get(
  '/product/all',
  adminController.verifyRestaurant,
  productController.getAllProducts
);
routerAdmin.post(
  '/product/create',
  adminController.verifyRestaurant,
  makeUploader('products').array('productImages', 5),
  productController.createNewProduct
);
routerAdmin.post(
  '/product/:id',
  adminController.verifyRestaurant,
  productController.updateChosenProduct
);

/*  USER */

routerAdmin.get(
  '/user/all',
  adminController.verifyRestaurant,
  adminController.getUsers
);

routerAdmin.post(
  '/user/create',
  adminController.verifyRestaurant,
  makeUploader('members').single('memberImage'),
  adminController.createAdminMember
);

routerAdmin.post(
  '/user/edit',
  adminController.verifyRestaurant,
  adminController.updateChosenUser
);

export default routerAdmin;
