import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { UserAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const AddPurchase = () => {
  const { userData } = UserAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const getCurrentDateTimeLocal = () => {
    const now = new Date();

    // Convert to Malaysia Time (UTC+8)
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);

    const year = malaysiaTime.getFullYear();
    const month = String(malaysiaTime.getMonth() + 1).padStart(2, '0');
    const day = String(malaysiaTime.getDate()).padStart(2, '0');
    const hours = String(malaysiaTime.getHours()).padStart(2, '0');
    const minutes = String(malaysiaTime.getMinutes()).padStart(2, '0');
    const seconds = String(malaysiaTime.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`; // Include seconds
  };

  const [form, setForm] = useState({
    customername: '',
    phoneno: '',
    icno: '', // Added ICNO field
    date: getCurrentDateTimeLocal(),
    employeecreated: userData?.username || '',
    itemid: '',
    status: 'open',
    timeofprice: '', // Added timeofprice field to store gold price ID
  });

  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: '',
    purity: '',
    weight: '0.00',
    employeecreated: ''
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  // Item details input handler (uppercase name)
  const handleItemDetailsChange = (e) => {
    const { name, value } = e.target;
    if (name === 'name') {
      setItemDetails(prev => ({ ...prev, [name]: value.toUpperCase() }));
    } else {
      setItemDetails(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const localDate = form.date;

      // Ensure item details are provided
      if (!itemDetails.name) {
        window.alert('Please enter item name');
        setLoading(false);
        return;
      }

      // First, insert the new inventory item and get its itemid
      const newItem = {
        name: itemDetails.name.toUpperCase(),
        type: itemDetails.type || '',
        purity: itemDetails.purity || '',
        weight: itemDetails.weight || '0.00',
        status: 'available',
        employeecreated: userData.username,
        datecreated: localDate
      };
      
      const { error: inventoryInsertError } = await supabase
        .from('inventory')
        .insert([newItem]);

      if (inventoryInsertError) {
        console.error('Inventory insert error:', inventoryInsertError);
        window.alert('Failed to add inventory item: ' + inventoryInsertError.message);
        setLoading(false);
        return;
      }

      // Retrieve the newly created itemid
      const { data: latestItem, error: fetchError } = await supabase
        .from('inventory')
        .select('itemid')
        .eq('name', newItem.name)
        .eq('employeecreated', userData.username)
        .order('datecreated', { ascending: false })
        .limit(1);

      if (fetchError || !latestItem || latestItem.length === 0) {
        window.alert('Failed to retrieve newly created item ID');
        setLoading(false);
        return;
      }

      const generatedItemId = latestItem[0].itemid;

      // Get the current gold price ID to store in timeofprice field
      const { data: goldPriceData, error: goldPriceError } = await supabase
        .from('goldprice_goldpurchase')
        .select('priceid')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (goldPriceError) {
        console.error('Error fetching current gold price ID:', goldPriceError);
        window.alert('Warning: Unable to fetch current gold price. The historical price record will not be saved.');
      } else {
        console.log('Current gold price ID fetched successfully:', goldPriceData.priceid);
      }

      // Build purchase payload referencing the newly created itemid
      const payload = {
        ...form,
        itemid: generatedItemId,
        date: localDate,
        timeofprice: goldPriceData?.priceid || null,
      };

      console.log('Submitting purchase with payload:', payload);

      // Insert into purchase table
      const { error } = await supabase.from('purchase').insert([payload]);

      if (error) {
        alert('Insert failed: ' + error.message);
        return;
      }

      // newly created item already set to 'reserved' on insert

      alert('Purchase added!');
      // Reset form and item details
      setForm({
        customername: '',
        phoneno: '',
        icno: '',
        date: getCurrentDateTimeLocal(),
        employeecreated: userData.username,
        itemid: '',
        status: 'open',
        timeofprice: '', // Reset timeofprice field
      });

      setItemDetails({
        name: '',
        type: '',
        purity: '',
        weight: '0.00',
        employeecreated: ''
      });

      navigate('/purchase/purchaseListing');
    } catch (error) {
      alert('An error occurred while adding the purchase');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">Add New Purchase</h1>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Customer Information */}
        <div className="bg-yellow-600 text-white py-3 pl-4 rounded-t-md">
          <h2 className="font-semibold">Customer Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-[13.5px]">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Customer Name</label>
                <input
                  type="text"
                  name="customername"
                  value={form.customername}
                  onChange={handleChange}
                  required
                  maxLength={50}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>

              <div className="mb-3">
                <label className="block text-gray-600 mb-1">IC No</label>
                <input
                  type="text"
                  name="icno"
                  value={form.icno}
                  onChange={handleChange}
                  required
                  maxLength={20}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>


              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Phone No</label>
                <input
                  type="text"
                  name="phoneno"
                  value={form.phoneno}
                  onChange={handleChange}
                  required
                  maxLength={15}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>
              
            </div>

            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  name="date"
                  value={form.date}
                  onChange={handleChange}
                  required
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>

              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Created By</label>
                <input
                  type="text"
                  name="employeecreated"
                  value={form.employeecreated}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Item Information */}
        <div className="bg-yellow-600 text-white py-3 pl-4 rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-600 mb-1">Item Name</label>
              <input
                type="text"
                name="name"
                value={itemDetails.name}
                onChange={handleItemDetailsChange}
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Type</label>
              <select
                name="type"
                value={itemDetails.type}
                onChange={handleItemDetailsChange}
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
              >
                <option value="">[PLEASE SELECT]</option>
                <option value="emas">EMAS</option>
                <option value="perak">PERAK</option>
                <option value="suasa">SUASA</option>
                <option value="emas second">EMAS SECOND</option>
              </select>
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Purity</label>
              <input
                type="text"
                name="purity"
                value={itemDetails.purity}
                onChange={handleItemDetailsChange}
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Weight (g)</label>
              <input
                type="number"
                name="weight"
                value={itemDetails.weight}
                onChange={handleItemDetailsChange}
                step="0.01"
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none"
              />
            </div>

          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end space-x-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200 disabled:bg-gray-400"
          >
            {loading ? 'Adding...' : 'Add Purchase'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddPurchase;