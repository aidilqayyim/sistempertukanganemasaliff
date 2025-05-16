import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';

const BookingDetails = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  useEffect(() => {
    if (!bookno) return;

    const getData = async () => {
      const { data, error } = await supabase
        .from('booking')
        .select('*, inventory(*)')
        .ilike('bookno', bookno)
        .limit(1)
        .single();

      if (error) setError(error.message);
      else setData(data);
    };

    getData();
  }, [bookno]);

  if (error) window.alert(`Error: ${error}`);
  if (!data) return <div className="text-gray-600 text-sm p-6">Loading booking details...</div>;

  return (
    <div className="bg-white shadow-md rounded-xl overflow-hidden mb-8">
      {/* Header */}
      <div className="border-b bg-yellow-50 p-5">
        <h2 className="text-xl font-bold text-yellow-700">Booking Details</h2>
      </div>

      {/* Booking Info */}
      <div className="px-10 py-6 grid grid-cols-2 gap-3 text-sm text-gray-700">
        {[
          ['Booking ID', data.bookno],
          ['Drop Date', data.dropdate, 'date'],
          ['Customer Name', data.customername],
          ['Pickup Date', data.pickupdate, 'date'],
          ['Tel. No', data.phoneno],
          ['Status', data.status]
        ].map(([label, value, type = 'text'], idx) => (
          <div key={idx} className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">{label}</label>
            <input
              type={type}
              value={value}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-50 focus:outline-none"
            />
          </div>
        ))}
        <div></div>
        <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Created By</label>
            <input
              type="text"
              value={data.employeecreated}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-50 focus:outline-none"
            />
        </div>


        {/* Description */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Description</label>
          <textarea
            value={data.description}
            readOnly
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[60px] text-xs bg-gray-50 focus:outline-none"
          />
        </div>

        {/* Notes */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Notes</label>
          <textarea
            value={data.notes}
            readOnly
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[80px] text-xs bg-gray-50 focus:outline-none"
          />
        </div>
      </div>

      {/* Inventory Info */}
      <div className="px-10 pb-8 pt-6 bg-gray-50 border-t">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Item Details</h3>
        <div className="grid grid-cols-2 gap-4 text-sm text-gray-700">
          {[
            ['Item ID', data.inventory.itemid],
            ['Making Charges (RM)', parseFloat(data.inventory.makingcharges).toFixed(2)],
            ['Item Name', data.inventory.name],
            ['Date Created', data.inventory.datecreated, 'date'],
            ['Type', data.inventory.type],
            ['Created By', data.inventory.employeecreated],
            ['Purity', data.inventory.purity]
          ].map(([label, value, type = 'text'], idx) => (
            <div key={idx} className="flex items-center space-x-6">
              <label className="w-32 font-semibold text-gray-600">{label}</label>
              <input
                type={type}
                value={value}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
              />
            </div>
          ))}

          {/* Weight - full width */}
          <div className="col-span-2 flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Weight (g)</label>
            <input
              type="text"
              value={parseFloat(data.inventory.weight).toFixed(2)}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingDetails;
