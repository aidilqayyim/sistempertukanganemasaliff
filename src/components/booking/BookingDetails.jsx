import React from 'react';
import { useLocation } from 'react-router-dom';

const BookingDetails = () => {
  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  return (
    <div>
        {bookno}
    </div>
  )
}

export default BookingDetails