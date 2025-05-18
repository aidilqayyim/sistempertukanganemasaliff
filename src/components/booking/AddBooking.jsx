import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';

const AddBooking = () => {
  const [form, setForm] = useState({
    bookno: '',
    customername: '',
    phoneno: '',
    pickupdate: '',
    dropdate: '',
    description: '',
    notes: '',
    employeecreated: '',
    status: '',
    itemid: '',  // updated here
  });

  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.selectedItem) {   // expecting selectedItem from popup
      setForm((prev) => ({ ...prev, itemid: event.data.selectedItemCode }));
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
      bookno: '',
      customername: '',
      phoneno: '',
      pickupdate: '',
      dropdate: '',
      description: '',
      notes: '',
      employeecreated: '',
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
          ['Booking ID', 'bookno'],
          ['Drop Date', 'dropdate', 'date'],
          ['Customer Name', 'customername'],
          ['Pickup Date', 'pickupdate', 'date'],
          ['Tel. No', 'phoneno'],
          ['Status', 'status'],
        ].map(([label, name, type = 'text'], idx) => (
          <div key={idx} className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">{label}</label>
            {name === 'status' ? (
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
                required
              >
                <option value="">Select Status</option>
                <option value="OPEN">OPEN</option>
                <option value="PICKED UP">PICKED UP</option>
                <option value="CANCELLED">CANCELLED</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            ) : (
              <input
                type={type}
                name={name}
                value={form[name]}
                onChange={handleChange}
                className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
                required
              />
            )}
          </div>
        ))}

        {/* Created By */}
        <div className="flex items-center space-x-6 col-span-2">
          <label className="w-32 font-semibold text-gray-600">Created By</label>
          <input
            type="text"
            name="employeecreated"
            value={form.employeecreated}
            onChange={handleChange}
            className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
            required
          />
        </div>

        {/* Item ID with popup */}
        <div className="flex items-center space-x-6 col-span-2">
          <label className="w-32 font-semibold text-gray-600">Item ID</label>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              name="itemid"
              value={form.itemid}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
            <button
              type="button"
              onClick={openPopup}
              className="border p-2 rounded bg-yellow-100 hover:bg-yellow-200"
            >
              🔍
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
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[60px] text-xs bg-white focus:outline-none"
          />
        </div>

        {/* Notes */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Notes</label>
          <textarea
            name="notes"
            value={form.notes}
            onChange={handleChange}
            className="border border-gray-300 rounded px-3 py-2 w-full min-h-[80px] text-xs bg-white focus:outline-none"
          />
        </div>

        {/* Submit Button */}
        <div className="col-span-2 mt-4 flex justify-end">
          <button
            type="submit"
            className="bg-yellow-500 text-white px-6 py-2 rounded hover:bg-yellow-600"
          >
            Submit Booking
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddBooking;
