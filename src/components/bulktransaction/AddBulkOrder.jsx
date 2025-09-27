import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { UserAuth } from '../../context/AuthContext';

const AddBulkOrder = () => {
  const navigate = useNavigate();
  const { userData } = UserAuth();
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
    date: getCurrentDateTimeLocal(),
    employeecreated: userData?.username || '',
    itemid: '',
    status: 'open'
  });

  const [isInstallment, setIsInstallment] = useState(false);

  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: '',
    purity: '',
    weight: '0.00',
    employeecreated: ''
  });

  const [items, setItems] = useState([]); // State to store multiple items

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
          employeecreated: inventoryData.employeecreated || ''
        });
      }
    }
  };

  const openPopup = () => {
    window.open(
      '/inventory/itemPopup',
      'ItemPopup',
      'width=1100,height=600,scrollbars=yes'
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  // Function to add an item to the list
  const addItem = async () => {
    if (!form.itemid) {
      window.alert('Please select an item before adding.');
      return;
    }

    // Check if the item is already added
    if (items.some(item => item.itemid === form.itemid)) {
      window.alert('This item has already been added.');
      return;
    }

    const { data: inventoryData, error } = await supabase
      .from('inventory')
      .select('*')
      .eq('itemid', form.itemid)
      .single();

    if (error) {
      window.alert('Error fetching item details: ' + error.message);
      return;
    }

    setItems(prev => [
      ...prev,
      {
        itemid: form.itemid,
        name: inventoryData.name,
        type: inventoryData.type,
        purity: inventoryData.purity,
        weight: inventoryData.weight,
        employeecreated: inventoryData.employeecreated,
        status: inventoryData.status, // Include the status field
      },
    ]);

    // Clear the item selection
    setForm(prev => ({ ...prev, itemid: '' }));
  };

  // Function to remove an item from the list
  const removeItem = (itemid) => {
    setItems(prev => prev.filter(item => item.itemid !== itemid));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (items.length === 0) {
        window.alert('Please add at least one item before submitting.');
        return;
      }

      const localDate = form.date;

      // Fetch the latest gold price UUID
      const { data: goldPriceData, error: goldPriceError } = await supabase
        .from('goldprice')
        .select('priceid')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (goldPriceError) {
        console.error('Error fetching gold price UUID:', goldPriceError);
        window.alert('Error fetching current gold price information.');
        return;
      }

      // Insert into bulkorder table
      const { data: bulkOrderData, error: bulkOrderError } = await supabase
        .from('bulkorder')
        .insert([
          {
            customername: form.customername,
            phoneno: form.phoneno,
            date: localDate,
            employeecreated: form.employeecreated,
            status: form.status,
            timeofprice: goldPriceData.priceid,
          },
        ])
        .select('bulkno')
        .single();

      if (bulkOrderError) {
        window.alert('Error inserting bulk order: ' + bulkOrderError.message);
        return;
      }

      const bulkno = bulkOrderData.bulkno;

      // Insert items into bulkorder_items table
      const bulkOrderItems = items.map(item => ({
        bulkno,
        itemid: item.itemid,
      }));

      const { error: bulkOrderItemsError } = await supabase
        .from('bulkorder_items')
        .insert(bulkOrderItems);

      if (bulkOrderItemsError) {
        window.alert('Error inserting bulk order items: ' + bulkOrderItemsError.message);
        return;
      }

      // Update inventory status for available items to reserved
      for (const item of items) {
        const { data: itemData, error: itemError } = await supabase
          .from('inventory')
          .select('status')
          .eq('itemid', item.itemid)
          .single();

        if (!itemError && itemData?.status === 'available') {
          await supabase
            .from('inventory')
            .update({ status: 'reserved' })
            .eq('itemid', item.itemid);
        }
      }

      window.alert('Bulk order added successfully!');
      setForm({
        customername: '',
        phoneno: '',
        date: getCurrentDateTimeLocal(),
        employeecreated: userData.username,
        itemid: '',
        status: 'open',
      });
      setItems([]);
      navigate('/bulktransaction/bulkOrderListing');
    } catch (error) {
      window.alert('An error occurred while adding the bulk order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">Add New Bulk Order</h1>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Customer Info Panel */}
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

              <div className="mb-3 flex gap-4">
                <div className="flex-1">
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
        </div>

        {/* Item Info Panel */}
        <div className="bg-yellow-600 text-white py-3 pl-4 rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="flex flex-row gap-4">
            <div className="w-[50%]">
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
            <div className="flex items-end">
              <button
                type="button"
                onClick={addItem}
                className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200"
              >
                Add Item
              </button>
            </div>
          </div>

          {/* Display added items */}
          <div className="mt-10">
            <table className="w-full border text-sm mb-4 text-center text-gray-600">
              <thead className="bg-gray-100">
                <tr className='bg-yellow-600 text-white text-sm'>
                  <th className="border px-2 py-2 font-semibold">No</th>
                  <th className="border px-2 py-2 font-semibold">Item ID</th>
                  <th className="border px-2 py-2 font-semibold">Name</th>
                  <th className="border px-2 py-2 font-semibold">Weight</th>
                  <th className="border px-2 py-2 font-semibold">Purity</th>
                  <th className="border px-2 py-2 font-semibold">Type</th>
                  <th className="border px-2 py-2 font-semibold">Status</th>
                  <th className="border px-2 py-2 font-semibold"></th>
                </tr>
              </thead>
              <tbody className='uppercase'>
                {items.map((item, index) => (
                  <tr key={item.itemid || index}>
                    <td className="px-2 py-3 border text-center">{index + 1}</td>
                    <td className="px-2 py-3 border text-center">{item.itemid}</td>
                    <td className="px-2 py-3 border text-center">{item.name}</td>
                    <td className="px-2 py-3 border text-center">{item.weight}</td>
                    <td className="px-2 py-3 border text-center">{item.purity}</td>
                    <td className="px-2 py-3 border text-center">{item.type}</td>
                    <td className="px-2 py-3 border text-center">{item.status}</td>
                    <td className="px-1 py-1 border text-center">
                      <button
                        className='bg-red-600 hover:bg-red-900 duration-100 text-white px-4 py-2 rounded text-[12.5px]'
                        onClick={() => {
                          removeItem(item.itemid);
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end space-x-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200 disabled:bg-gray-400"
          >
            {loading ? 'Adding...' : 'Add Bulk Order'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddBulkOrder;

