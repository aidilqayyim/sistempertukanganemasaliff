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
    employeecreated: userData?.username || '',
    status: 'In repair',
    itemid: '',
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData])
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: '',
    purity: '',
    weight: '0.00',
    makingcharges: '0.00',
    employeecreated: ''
  });

  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = async (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.selectedItem) {
      const itemId = event.data.selectedItem;
      setForm((prev) => ({ ...prev, itemid: itemId }));
      
      // Fetch the inventory data for the selected item
      if (itemId) {
        const { data: inventoryData, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('itemid', itemId)
          .single();
        
        if (error) {
          setError(error.message);
        } else if (inventoryData) {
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
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Ensure item ID is selected
    if (!form.itemid) {
      setLoading(false);
      window.alert('Please select an item before submitting the booking.');
      return;
    }

    // Insert booking
    const { error } = await supabase.from('booking').insert([form]);
    
    if (error) {
      setLoading(false);
      setError(error.message);
      window.alert('Insert failed: ' + error.message);
      return;
    }

    // Check if item status is "available"
    const { data: itemData, error: itemError } = await supabase
      .from('inventory')
      .select('status')
      .eq('itemid', form.itemid)
      .single();

    if (itemError) {
      setLoading(false);
      setError(itemError.message);
      window.alert('Insert succeeded but failed to check item status: ' + itemError.message);
      return;
    }

    if (itemData?.status === 'available') {
      // Update item status to Reserved
      const { error: updateError } = await supabase
        .from('inventory')
        .update({ status: 'reserved' })
        .eq('itemid', form.itemid);

      if (updateError) {
        setLoading(false);
        return;
      }
    }

    setLoading(false);
    window.alert('Booking added!');

    // Reset form and item details
    setForm({
      customername: '',
      phoneno: '',
      pickupdate: '',
      dropdate: '',
      description: '',
      notes: '',
      employeecreated: userData.username,
      status: 'In repair',
      itemid: '',
    });
    setItemDetails({
      name: '',
      type: '',
      purity: '',
      weight: '0.00',
      makingcharges: '0.00',
      employeecreated: ''
    });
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

        {/* Item Details Panel */}
        <div className="bg-yellow-600 text-white pl-4 py-3 rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            {/* Item ID with search */}
            <div className="">
              <label className="block text-gray-600 mb-1">Item ID</label>
              <div className="flex">
                <input
                  type="text"
                  name="itemid"
                  value={form.itemid}
                  readOnly
                  required
                  className="border border-gray-300 rounded-l px-3 py-2 w-full bg-white focus:outline-none uppercase"
                />
                <button 
                  type="button"
                  onClick={openPopup}
                  className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none uppercase"
                >
                  <Search size={18} />
                </button>
              </div>
            </div>
            
            {/* Item Name */}
            <div className="">
              <label className="block text-gray-600 mb-1">Item Name</label>
              <input
                type="text"
                value={itemDetails.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>
            
            {/* Item Type */}
            <div className="">
              <label className="block text-gray-600 mb-1">Type</label>
              <input
                type="text"
                value={itemDetails.type}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>
            
            {/* Purity */}
            <div className="">
              <label className="block text-gray-600 mb-1">Purity</label>
              <input
                type="text"
                value={itemDetails.purity}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>
            
            {/* Weight */}
            <div className="">
              <label className="block text-gray-600 mb-1">Weight (g)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.weight).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>
            
            {/* Making Charges */}
            <div className="">
              <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.makingcharges).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div className="mb-4">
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