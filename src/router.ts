import express from 'express';
const router = express.Router();
import memberController from './controllers/member.controller';
import membershipController from './controllers/membership.controller';
import uploader from './libs/utils/uploader';
import productController from './controllers/product.controller';
import orderController from './controllers/order.controller';

router.get('/', memberController.goHome);

router.get('/login', memberController.getLogin);

router.get('/signup', memberController.getSignup);

router.post('/member/login', memberController.login);
router.post('/member/signup', memberController.signup);
router.post(
  '/member/logout',
  memberController.verifyAuth,
  memberController.logout
);
router.get(
  '/member/detail',
  memberController.verifyAuth,
  memberController.getMemberDetail
);
router.post(
  '/member/update',
  memberController.verifyAuth,
  uploader('members').single('memberImage'),
  memberController.updateMember
);
router.get(
  '/member/membership',
  memberController.verifyAuth,
  membershipController.getMembership
);
router.post(
  '/member/membership/test',
  memberController.verifyAuth,
  membershipController.activateTestMembership
);
router.get('/member/top-users', memberController.getTopUsers);
router.get('/member/admin', memberController.getAdmin);

router.get('/product/all', productController.getProducts);
router.get(
  '/product/:id',
  memberController.retrieveAuth,
  productController.getProduct
);

router.post(
  '/order/create',
  memberController.verifyAuth,
  orderController.createOrder
);
router.get(
  '/order/all',
  memberController.verifyAuth,
  orderController.getMyOrders
);
router.post(
  '/order/update',
  memberController.verifyAuth,
  orderController.updateOrder
);

export default router;
