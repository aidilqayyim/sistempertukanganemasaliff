import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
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

    return `${year}-${month}-${day}T${hours}:${minutes}`;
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
    makingcharges: '0.00',
    employeecreated: ''
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData]);

  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = async (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.selectedItem) {
      const itemId = event.data.selectedItem;
      setForm(prev => ({ ...prev, itemid: itemId }));

      const { data: inventoryData, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('itemid', itemId)
        .single();

      if (!error && inventoryData) {
        setItemDetails({
          name: inventoryData.name || '',
          type: inventoryData.type || '',
          purity: inventoryData.purity || '',
          weight: inventoryData.weight || '0.00',
          makingcharges: inventoryData.makingcharges || '0.00',
          employeecreated: inventoryData.employeecreated || ''
        });
      }
    }
  };

  const openPopup = () => {
    window.open('/inventory/itemPopup', 'ItemPopup', 'width=1100,height=600,scrollbars=yes');
  };


  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const localDate = form.date;

      // Ensure item ID is selected
      if (!form.itemid) {
        window.alert('Please select an item before submitting the booking.');
        return;
      }

      // Get the current gold price ID to store in timeofprice field
      const { data: goldPriceData, error: goldPriceError } = await supabase
        .from('goldprice')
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

      const payload = {
        ...form,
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

      // Check current item status
      const { data: itemData, error: itemError } = await supabase
        .from('inventory')
        .select('status')
        .eq('itemid', form.itemid)
        .single();

      if (itemError) {
        alert('Purchase added but failed to fetch item status: ' + itemError.message);
      } else if (itemData?.status === 'available') {
        // Update item status to "reserved"
        await supabase
          .from('inventory')
          .update({ status: 'reserved' })
          .eq('itemid', form.itemid);
      }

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
        makingcharges: '0.00',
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
              <label className="block text-gray-600 mb-1">Item ID</label>
              <div className="flex">
                <input
                  type="text"
                  name="itemid"
                  value={form.itemid}
                  readOnly
                  className="border border-gray-300 rounded-l px-3 py-2 w-full bg-white focus:outline-none uppercase"
                />
                <button
                  type="button"
                  onClick={openPopup}
                  className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none"
                >
                  <Search size={18} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Item Name</label>
              <input
                type="text"
                value={itemDetails.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Type</label>
              <input
                type="text"
                value={itemDetails.type}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Purity</label>
              <input
                type="text"
                value={itemDetails.purity}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Weight (g)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.weight).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.makingcharges).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Created By</label>
              <input
                type="text"
                value={itemDetails.employeecreated}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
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