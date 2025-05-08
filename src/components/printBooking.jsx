import React from 'react';
import './styles/PrintBooking.css'
import logo from './assets/logo-transparent.png';

const Receipt = () => {
  return (
    <div className='flex justify-center items-center'>
      <div className='receipt-container'>
        <div className='flex justify-between items-end border-b-gray-200 border-b-[1px] w-full h-auto'>
          <img src={logo} className='w-32 h-auto object-cover' />
          <h1 className='text-[#494949] font-medium text-2xl mb-2'>Booking Invoice</h1>
        </div >
        <div className='flex justify-between items-end border-b-gray-200 border-b-[1px] w-full h-auto'>

        </div>
      </div>
    </div>
  );
};

export default Receipt;
