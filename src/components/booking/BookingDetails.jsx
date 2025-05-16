import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search, ChevronDown } from 'lucide-react';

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
    <div className='bg-white shadow rounded mb-6'>
      <div className=''>
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Booking Details</h2>
        </div>
        <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px]">

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Booking ID</label>
            <input
              value={data.bookno}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Drop Date</label>
            <input
              value={data.dropdate}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="date"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Customer Name</label>
            <input
              value={data.customername}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase text-xs"
              type="text"
              readOnly
            />
          </div>

            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Pickup Date</label>
              <input
                value={data.pickupdate}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
                type="date"
                readOnly
              />
            </div>

            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Tel. No</label>
              <div className='flex space-x-2'>
                <input
                  value={data.phoneno}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs"
                  type="text"
                  readOnly
                />
              </div>
            </div>

            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Status</label>
              <input
                className="appearance-none border w-[140px] h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs uppercase"
                value={data.status}
                readOnly
              />
            </div>
            <div></div>
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Created By</label>
              <input
                className="appearance-none border w-[140px] h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs uppercase"
                value={data.employeecreated}
                readOnly
              />
            </div>

            <div className="flex flex-row space-x-10 items-start col-span-2 mt-2">
              <label className="w-32 font-semibold text-gray-600 mb-1">Description</label>
              <div className='flex space-x-2'>
                <textarea
                  value={data.description}
                  className="border min-w-[500px] min-h-16 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs text-start"
                  type="text"
                  readOnly
                />
              </div>
            </div>
            <div className="flex flex-row space-x-10 items-start col-span-2 mt-2">
              <label className="w-32 font-semibold text-gray-600 mb-1">Notes</label>
              <div className='flex space-x-2'>
                <textarea
                  value={data.notes}
                  className="border min-w-[500px] min-h-24 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs text-start"
                  type="text"
                  readOnly
                />
              </div>
            </div>
        </div>
      </div>
      <div className="pt-5 pb-10 px-10">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Item Details</h3>
        <div className="grid grid-cols-2 gap-x-10 gap-y-3 text-[13.5px]">
          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Item ID</label>
            <input
              value={data.inventory.itemid}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Making Charges (RM)</label>
            <input
              value={parseFloat(data.inventory.makingcharges).toFixed(2)}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Item Name</label>
            <input
              value={data.inventory.name}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Date Created</label>
            <input
              value={data.inventory.datecreated}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="date"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Type</label>
            <input
              value={data.inventory.type}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Created By</label>
            <input
              value={data.inventory.employeecreated}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>

          <div className="flex flex-row space-x-10 items-center col-span-2">
            <label className="w-32 font-semibold text-gray-600 mb-1">Weight (g)</label>
            <input
              value={parseFloat(data.inventory.weight).toFixed(2)}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>
          <div className="flex flex-row space-x-10 items-center">
            <label className="w-32 font-semibold text-gray-600 mb-1">Purity</label>
            <input
              value={data.inventory.purity}
              className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
              type="text"
              readOnly
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingDetails;
