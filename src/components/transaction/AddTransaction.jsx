import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import { UserAuth } from '../../context/AuthContext';

const AddTransaction = () => {
  const { userData } = UserAuth();

  // Get today's date in YYYY-MM-DD format
  const todayDate = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    customername: '',
    phoneno: '',
    paymenttype: '',
    employeecreated: userData.username,
    itemid: '',
    date: todayDate,
  });

  const [loading, setLoading] = useState(false);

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
    setLoading(true);
    const { data, error } = await supabase.from('transaction').insert([form]);
    setLoading(false);

    if (error) return alert('Insert failed: ' + error.message);
    alert('Transaction added!');
    setForm({
      customername: '',
      phoneno: '',
      paymenttype: '',
      employeecreated: userData.username,
      itemid: '',
      date: todayDate,
    });
  };

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">
          Add New Transaction
        </h1>
      </div>

      <div className="bg-yellow-600 text-white py-3 pl-4 flex justify-between items-center rounded-t-md">
        <h2 className="font-semibold">Information</h2>
      </div>

      {/* White Background Form Box */}
      <div className="bg-white shadow-md rounded-b-md p-10">
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-2 gap-3 text-sm text-gray-700"
        >
          {/* Basic Fields */}
          {[
            ['Customer Name', 'customername'],
            ['Phone No', 'phoneno'],
          ].map(([label, name], idx) => (
            <div key={idx} className="flex items-center space-x-6">
              <label className="w-32 font-semibold text-gray-600">{label}</label>
              <input
                type="text"
                name={name}
                value={form[name]}
                onChange={handleChange}
                className="border border-gray-300 rounded px-3 py-2 w-80 text-[13.5px] uppercase focus:outline-none bg-gray-50"
                required
              />
            </div>
          ))}

          {/* Payment Type Dropdown */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Payment Type</label>
            <select
              name="paymenttype"
              value={form.paymenttype}
              onChange={handleChange}
              className="border border-gray-300 rounded px-3 py-2 w-80 text-sm bg-gray-50 focus:outline-none"
              required
            >
              <option value="">[Select]</option>
              <option value="CASH">CASH</option>
              <option value="CARD">CARD</option>
              <option value="QR TRANSFER">QR TRANSFER</option>
            </select>
          </div>

          {/* Created By */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Created By</label>
            <input
              type="text"
              name="employeecreated"
              value={form.employeecreated}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-[13.5px] uppercase bg-gray-50 focus:outline-none"
            />
          </div>

          {/* Date */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Date</label>
            <input
              type="date"
              name="date"
              value={form.date}
              onChange={handleChange}
              className="border border-gray-300 rounded px-3 py-2 w-80 text-sm bg-gray-50 focus:outline-none"
              required
            />
          </div>

          {/* Item ID Selector */}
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

          {/* Submit Button */}
          <div className="col-span-2 mt-4 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200"
            >
              {loading ? 'Submitting...' : 'Submit Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddTransaction;
