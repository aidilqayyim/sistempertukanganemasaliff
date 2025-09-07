import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { UserAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const AddItem = () => {
  const { userData } = UserAuth();
  const navigate = useNavigate();

  // Malaysia timestamp for display (DD/MM/YYYY hh:mm AM/PM)
  const getCurrentDateTimeLocal = () => {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);

    const day = String(malaysiaTime.getDate()).padStart(2, '0');
    const month = String(malaysiaTime.getMonth() + 1).padStart(2, '0');
    const year = malaysiaTime.getFullYear();

    let hours = malaysiaTime.getHours();
    const minutes = String(malaysiaTime.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const formattedHours = String(hours).padStart(2, '0');

    return `${day}/${month}/${year} ${formattedHours}:${minutes} ${ampm}`;
  };

  const [form, setForm] = useState({
    name: '',
    weight: '',
    purity: '',
    makingcharges: '',
    type: '',
    datecreated: getCurrentDateTimeLocal(),            // Display format
    datecreatedISO: new Date().toISOString(),          // ISO format for DB
    employeecreated: userData?.username || '',
    status: 'available',
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData]);

  const formatWeight = (weight) => {
    if (!weight) return '';
    
    const numWeight = parseFloat(weight);
    const decimalPlaces = (numWeight.toString().split('.')[1] || '').length;
    
    if (decimalPlaces <= 2) {
      return numWeight.toFixed(2);
    }
    
    return numWeight.toString();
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
      weight: parseFloat(form.weight || 0).toFixed(4),
      purity: form.purity,
      makingcharges: form.makingcharges === '' ? 0.00 : parseFloat(form.makingcharges).toFixed(2),      
      type: form.type,
      datecreated: form.datecreatedISO,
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
        datecreated: getCurrentDateTimeLocal(),
        datecreatedISO: new Date().toISOString(),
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
                  type="number"
                  value={form.weight ? formatWeight(form.weight) : ''}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                  required
                  step="0.0001"
                  min="0"
                  max="999999.9999"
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
                  type="number"
                  name="makingcharges"
                  value={form.makingcharges ? Number(form.makingcharges).toFixed(2) : ''}
                  onChange={handleChange}
                  className='border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase'
                  step="0.01"
                  min="0"
                  max="999999.99"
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
