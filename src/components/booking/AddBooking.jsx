import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import { UserAuth } from '../../context/AuthContext';

const AddBooking = () => {
  const { userData } = UserAuth();

  const [form, setForm] = useState({
    bookno: '',
    customername: '',
    phoneno: '',
    pickupdate: '',
    dropdate: '',
    description: '',
    notes: '',
    employeecreated: userData.username,
    status: 'In repair',
    itemid: '',  // updated here
  });



  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = (event) => {
  if (event.origin !== window.location.origin) return;
  
  if (event.data?.selectedItem) {
    setForm((prev) => ({ ...prev, itemid: event.data.selectedItem }));
  }
};

  const openPopup = () => {
    window.open(
      '/inventory/itemPopup',
      'ItemPopup',
      'width=800,height=600,scrollbars=yes'
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase.from('booking').insert([form]);
    if (error) return alert('Insert failed: ' + error.message);
    alert('Booking added!');
    setForm({
      customername: '',
      phoneno: '',
      pickupdate: '',
      dropdate: '',
      description: '',
      notes: '',
      employeecreated: userData.username,
      status: '',
      itemid: '',
    });
  };

  return (
    <div className="bg-white shadow-md rounded-xl overflow-hidden mb-8">
      <div className="border-b bg-yellow-50 p-5">
        <h2 className="text-xl font-bold text-yellow-700">Add Booking</h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="px-10 py-6 grid grid-cols-2 gap-3 text-sm text-gray-700"
      >
        {/* Booking fields */}
        {[
          ['Customer Name', 'customername'],
          ['Drop Date', 'dropdate', 'date'],
          ['Tel. No', 'phoneno'],
          ['Pickup Date', 'pickupdate', 'date'],
        ].map(([label, name, type = 'text'], idx) => (
          <div key={idx} className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">{label}</label>
            <input
              type={type}
              name={name}
              value={form[name]}
              onChange={handleChange}
              className="border border-gray-300 rounded px-3 py-2 w-80 text-[13.5px] uppercase focus:outline-none bg-gray-50"
              required
            />
          </div>
        ))}
        <div></div>
        {/* Created By */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Created By</label>
          <input
            type="text"
            name="employeecreated"
            value={form.employeecreated}
            onChange={handleChange}
            className="border border-gray-300 rounded px-3 py-2 w-80 text-[13.5px] uppercase bg-gray-50 focus:outline-none"
            required
            readOnly
          />
        </div>

        {/* Item ID with popup */}
        <div className="flex items-center space-x-6 col-span-2 mt-10">
          <label className="w-32 font-semibold text-gray-600">Item ID</label>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              name="itemid"
              value={form.itemid}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-[13.5px] uppercase bg-gray-50 focus:outline-none"
            />
            <button
              type="button"
              onClick={openPopup}
              className="border w-10 h-8 border-gray-300 rounded flex items-center justify-center py-1 px-2 cursor-pointer hover:bg-gray-100 duration-200"
            >
              <Search size={18} />
            </button>
          </div>
        </div>

        {/* Description */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[70px] text-[13.5px] bg-gray-50 focus:outline-none"
          />
        </div>

        {/* Notes */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Notes</label>
          <textarea
            name="notes"
            value={form.notes}
            onChange={handleChange}
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[90px] text-xs bg-gray-50 focus:outline-none"
          />
        </div>

        {/* Submit Button */}
        <div className="col-span-2 mt-4 flex justify-end">
          <button
            type="submit"
            className="bg-gray-700 text-white px-3 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm"
          >
            Submit
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddBooking;
