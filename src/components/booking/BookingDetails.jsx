import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';

const BookingDetails = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  useEffect(() => {
    if (!bookno) return; // skip if no bookingNo

    const getData = async () => {
      const { data, error } = await supabase
        .from('booking')
        .select('*, inventory(*)')
        .ilike('bookno', bookno)
        .limit(1)
        .single();  // use `.single()` to get object directly
      
      if (error) {
        setError(error.message);
      } else {
        setData(data);
      }
    };

    getData();
  }, [bookno]);

  if (error) window.alert(`Error: ${error.message}`);
  if (!data) return <div>Loading...</div>;

  return (
    <div>
      <h1>Booking Details</h1>
      <p>Customer Name: {data.customername}</p>
      <p>Booking No: {data.bookno}</p>
      <p>Item: {data.inventory?.name || 'N/A'}</p>
      <p>Description: {data.description}</p>
      <p>Drop Date: {data.dropdate}</p>
      <p>Pickup Date: {data.pickupdate}</p>
      <p>Status: {data.status}</p>
      <p>Item: {data.inventory.name}</p>
    </div>
  );
};

export default BookingDetails;
