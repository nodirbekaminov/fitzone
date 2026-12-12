import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 } from 'uuid';

/** MULTER IMAGE UPLOADER **/
function getTargetImageStorage(address: any) {
  const destination = path.resolve(process.cwd(), 'uploads', address);
  fs.mkdirSync(destination, { recursive: true });

  return multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, destination);
    },
    filename: function (req, file, cb) {
      const extension = path.parse(file.originalname).ext;
      const random_name = v4() + extension;
      cb(null, random_name);
    },
  });
}

const makeUploader = (address: string) => {
  const storage = getTargetImageStorage(address);
  return multer({ storage: storage });
};

export default makeUploader;
