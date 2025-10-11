import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { UserAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

const AddBooking = () => {
  const { userData } = UserAuth();
  const navigate = useNavigate();

  // Get current date in YYYY-MM-DD format for date input
  const getCurrentDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  
  const [form, setForm] = useState({
    bookno: '',
    customername: '',
    phoneno: '',
    pickupdate: '',
    dropdate: getCurrentDate(),
    description: '',
    notes: '',
    employeecreated: userData?.username || '',
    status: 'open',
    itemid: ''
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData])
  
  const [error, setError] = useState('');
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
  
  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: '',
    purity: '',
    weight: '0.00',
    employeecreated: ''
  });

  const [items, setItems] = useState([]); // State to store multiple items

  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = async (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.selectedItem) {
      const itemId = event.data.selectedItem;
      setForm(prev => ({ ...prev, itemid: itemId }));
    }
  };

  const openPopup = () => {
    window.open(
      '/inventory/itemPopup',
      'ItemPopup',
      'width=1100,height=600,scrollbars=yes'
    );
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
        status: inventoryData.status,
        description: '', // Start with empty description for user input
      },
    ]);

    // Clear the item selection
    setForm(prev => ({ ...prev, itemid: '' }));
  };

  // Function to update item description
  const updateItemDescription = (itemid, description) => {
    setItems(prev => prev.map(item => 
      item.itemid === itemid 
        ? { ...item, description: description.toUpperCase() }
        : item
    ));
  };

  // Function to remove an item from the list
  const removeItem = (itemid) => {
    setItems(prev => prev.filter(item => item.itemid !== itemid));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (items.length === 0) {
        window.alert('Please add at least one item before submitting.');
        setLoading(false);
        return;
      }

      // Insert the booking first
      const bookingData = {
        customername: form.customername,
        phoneno: form.phoneno,
        pickupdate: form.pickupdate,
        dropdate: form.dropdate,
        description: form.description,
        notes: form.notes,
        employeecreated: form.employeecreated,
        status: form.status,
        date: getCurrentDateTimeLocal()
      };

      const { data: bookingResult, error: bookingError } = await supabase
        .from('booking')
        .insert([bookingData])
        .select('bookno')
        .single();
      
      if (bookingError) {
        throw new Error('Failed to add booking: ' + bookingError.message);
      }

      const bookno = bookingResult.bookno;

      // Insert all items into booking_items table
      const bookingItems = items.map(item => ({
        bookno,
        itemid: item.itemid,
        description: item.description || ''
      }));

      const { error: bookingItemsError } = await supabase
        .from('booking_items')
        .insert(bookingItems);

      if (bookingItemsError) {
        throw new Error('Failed to insert booking items: ' + bookingItemsError.message);
      }

      // Update inventory status for available items only
      for (const item of items) {
        if (item.status === 'available') {
          await supabase
            .from('inventory')
            .update({ status: 'reserved' })
            .eq('itemid', item.itemid);
        }
      }

      setLoading(false);
      window.alert('Booking added successfully!');

      // Reset form and items
      setForm({
        customername: '',
        phoneno: '',
        pickupdate: '',
        dropdate: getCurrentDate(),
        description: '',
        notes: '',
        employeecreated: userData.username,
        status: 'open',
        itemid: ''
      });
      setItems([]);

      // Redirect to booking listing page
      navigate('/booking/bookingListing');
    } catch (err) {
      setLoading(false);
      setError(err.message);
      window.alert(err.message);
    }
  };

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className="text-gray-600 text-sm p-6">Loading...</div>;

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">
          Add New Booking
        </h1>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Main Information Panel */}
        <div className="bg-yellow-600 text-white py-3 pl-4 flex justify-between items-center rounded-t-md">
          <h2 className="font-semibold">Booking Information</h2>
        </div>

        {/* Booking Details Form */}
        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-[13.5px]">
          <div className="grid grid-cols-2 gap-4">
            {/* Left Column */}
            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Name</label>
                <input
                  type="text"
                  name="customername"
                  value={form.customername}
                  onChange={handleChange}
                  maxLength={50}
                  required
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>
              
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Tel. No</label>
                <input
                  type="text"
                  name="phoneno"
                  value={form.phoneno}
                  onChange={handleChange}
                  maxLength={15}
                  required
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>
              
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  maxLength={100}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>
            </div>
            
            {/* Right Column */}
            <div>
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
              
              <div className="mb-3 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-600 mb-1">Pickup Date</label>
                  <input
                    type="date"
                    name="pickupdate"
                    value={form.pickupdate}
                    onChange={handleChange}
                    required
                    className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Drop Date</label>
                  <input
                    type="date"
                    name="dropdate"
                    value={form.dropdate}
                    onChange={handleChange}
                    required
                    className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                  />
                </div>
              </div>
              
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Status</label>
                <input
                  type="text"
                  value={form.status}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                />
              </div>
            </div>
          </div>
          
          <div className="mt-0">
            <label className="block text-gray-600 mb-1">Notes</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              maxLength={100}
              className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none h-20 uppercase"
            />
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
                  <th className="border px-2 py-2 font-semibold">Description</th>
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
                    <td className="px-1 py-1 border text-center">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateItemDescription(item.itemid, e.target.value)}
                        maxLength={100}
                        className="border border-gray-300 rounded px-2 py-1 w-full focus:outline-none uppercase text-center text-xs"
                      />
                    </td>
                    <td className="px-1 py-1 border text-center">
                      <button
                        type="button"
                        className='bg-red-600 hover:bg-red-900 duration-100 text-white px-4 py-2 rounded text-[12.5px]'
                        onClick={() => removeItem(item.itemid)}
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

        {/* Action buttons */}
        <div className="flex justify-end space-x-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200"
          >
            {loading ? 'Submitting...' : 'Submit Booking'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddBooking;