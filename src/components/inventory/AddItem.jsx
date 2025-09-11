import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { UserAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const AddItem = () => {
  const { userData } = UserAuth();
  const navigate = useNavigate();

  // Malaysia timestamp for display (DD/MM/YY HH:mm AM/PM)
  const getCurrentMalaysiaTimestampDisplay = () => {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);
    
    return malaysiaTime.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).replace(',', '');
  };

  // Malaysia timestamp for database (DD/MM/YY HH:mm:ss)
  const getCurrentMalaysiaTimestampDB = () => {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);
    
    return malaysiaTime.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).replace(',', '');
  };

  const [form, setForm] = useState({
    name: '',
    weight: '',
    purity: '',
    makingcharges: '',
    type: '',
    datecreated: getCurrentMalaysiaTimestampDisplay(),
    employeecreated: userData?.username || '',
    status: 'available',
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData]);

  // Format weight based on decimal places
  const formatWeight = (weightValue) => {
    const weight = parseFloat(weightValue);
    if (isNaN(weight)) return '0.00';
    
    // Get the number of decimal places
    const decimalPlaces = (weight.toString().split('.')[1] || '').length;
    
    // Format based on decimal places
    if (decimalPlaces === 0) return weight.toFixed(2);
    if (decimalPlaces === 1) return weight.toFixed(2);
    if (decimalPlaces > 4) return weight.toFixed(4);
    
    // If 2, 3, or 4 decimal places, leave as is
    return weight.toString();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'makingcharges') {
      const numValue = parseFloat(value);
      if (numValue > 999999.99) {
        window.alert("Making charges cannot exceed 999,999.99");
        return;
      }
    }

    if (name === 'weight') {
      const numValue = parseFloat(value);
      if (numValue > 999999.9999) {
        window.alert("Weight cannot exceed 999,999.9999g");
        return;
      }
    }

    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      name: form.name,
      weight: formatWeight(form.weight),
      purity: form.purity,
      makingcharges: form.makingcharges === '' ? '0.00' : parseFloat(form.makingcharges).toFixed(2),      
      type: form.type,
      datecreated: getCurrentMalaysiaTimestampDB(),
      employeecreated: form.employeecreated,
      status: form.status,
    };

    const { error } = await supabase.from('inventory').insert([payload]);

    if (error) {
      alert('Insert failed: ' + error.message);
    } else {
      alert('Item added!');
      setForm({
        name: '',
        weight: '',
        purity: '',
        makingcharges: '',
        type: '',
        datecreated: getCurrentMalaysiaTimestampDisplay(),
        employeecreated: userData?.username || '',
        status: 'available',
      });
      navigate('/inventory/ItemListing');
    }
  };

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">Item Details</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]">
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 mb-4">
            {/* Left */}
            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Item Name</label>
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                  required
                  maxLength={30}
                />
              </div>

              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Weight (g)</label>
                <input
                  name="weight"
                  type="text"
                  value={form.weight}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                  required
                />
              </div>

              <div className="mb-0">
                <label className="block text-gray-600 mb-1">Purity</label>
                <input
                  name="purity"
                  value={form.purity}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                  required
                  maxLength={10}                
                />
              </div>

              <div className="mb-0 mt-3">
                <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
                <input
                  type="text"
                  name="makingcharges"
                  value={form.makingcharges}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                />
              </div>

              <div className="mb-0 mt-3">
                <label className="block text-gray-600 mb-1">Type</label>
                <select
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                  required
                >
                  <option value="" disabled>[Please select]</option>
                  <option value="emas">emas</option>
                  <option value="perak">perak</option>
                  <option value="suasa">suasa</option>
                  <option value="emas second">emas second</option> {/* Added option */}
                </select>
              </div>
            </div>

            {/* Right */}
            <div className="mb-3">
              <div>
                <label className="block text-gray-600 mb-1">Date Created</label>
                <input
                  name="datecreated"
                  type="text"
                  value={form.datecreated}
                  readOnly
                  className='border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-3'
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Created By</label>
                <input
                  name="employeecreated"
                  type="text"
                  value={form.employeecreated}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-3"
                />
              </div>
              <div className="mb-0">
                <label className="block text-gray-600 mb-1">Status</label>
                <input
                  name="status"
                  value={form.status}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-3"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end space-x-4">
          <button
            type="submit"
            className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200"
          >
            Add Item
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddItem;