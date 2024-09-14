import React from 'react'
import './Footer.css'
import { assets } from '../../assets/assets'

const Footer = () => {
  return (
    <div className='footer' id='footer'>
      <div className="footer-content">
        <div className="footer-content-left">
          <img src={assets.logo} alt="" style={{ height: '100px', width: '200px' }} />
          <p>Utopia is an established resort in Sanchi providing excellent services to customers. We provide 360-degree services, including pick-up, sightseeing, and luxurious stay at Mahals like architecture at the best prices. We are the preferred destination for travelers exploring the natural beauty of Sanchi. Enjoy a relaxing and a memorable holiday experience with Utopia Resort.</p>
          <div className="footer-social-icons">
            <a href="https://www.facebook.com/people/The-Utopia-Resort/100087242258411/?mibextid=LQQJ4d" target="_blank" rel="noopener noreferrer">
              <img src={assets.facebook_icon} alt="Facebook" style={{height: '44px', width: '44px'}}/>
            </a>

            <a href="https://x.com/utopia_resort?s=21&t=RhqxyEU3try5wJNYhykdeg" target="_blank" rel="noopener noreferrer">
              <img src={assets.twitter_icon} alt="X (Twitter)" style={{height: '44px', width: '44px'}}/>
            </a>

            <a href="https://www.instagram.com/theutopiaresort/?igshid=YmMyMTA2M2Y%3D" target="_blank" rel="noopener noreferrer">
              <img src={assets.linkedin_icon} alt="Instagram" style={{height: '44px', width: '44px'}} />
            </a>
          </div>
        </div>
        <div className="footer-content-center">
          <h2>COMPANY</h2>
          <ul>
            <li>Home</li>
            <li>About us</li>
            <li>Delivery</li>
            <li>Privacy policy</li>
            <a href="https://theutopiaresort.com/"><li>Main Website</li></a>
          </ul>
        </div>
        <div className="footer-content-right">
          <h2>GET IN TOUCH</h2>
          <ul>
            <li>(+91) 898 224 9102</li>
            <li>utopiasanchi@gmail.com</li>
          </ul>
        </div>
      </div>
      <hr />
      <p className="footer-copyright">Website: Built by Kunj Maheshwari</p>
    </div>
  )
}

export default Footer
