import logo from './logo.png';
import add_icon from './add_icon.png';
import order_icon from './order_icon.png';
import profile_image from './profile_image.png';
import upload_area from './upload_area.png';
import parcel_icon from './parcel_icon.png';

const rawApiUrl =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000' : '');

export const url = rawApiUrl.replace(/\/+$/, '');

if (import.meta.env.PROD && !url) {
  console.error(
    'VITE_API_URL is not configured for this Admin production build. Set VITE_API_URL in Vercel project settings.'
  );
}

export const currency = '₹';

export const assets = {
  logo,
  add_icon,
  order_icon,
  profile_image,
  upload_area,
  parcel_icon,
};
