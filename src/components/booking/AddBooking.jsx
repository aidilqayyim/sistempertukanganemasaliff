import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { UserAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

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
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData])
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Get current Malaysia timestamp
  const getCurrentMalaysiaTimestamp = () => {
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
  
  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: 'emas',
    purity: '',
    weight: '0.00',
    makingcharges: '0.00',
    status: 'reserved'
  });

  // Format weight: if one decimal point, format to two, if two or more (max 4), leave as is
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

  const handleItemDetailsChange = (e) => {
    const { name, value } = e.target;
    setItemDetails((prev) => ({ ...prev, [name]: value }));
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
      // First, insert the new item into inventory to get the generated itemid
      const newItem = {
        name: itemDetails.name,
        type: itemDetails.type,
        purity: itemDetails.purity,
        weight: formatWeight(itemDetails.weight),
        makingcharges: itemDetails.makingcharges,
        status: 'reserved',
        employeecreated: userData.username,
        datecreated: getCurrentMalaysiaTimestamp()
      };

      const { error: inventoryError } = await supabase
        .from('inventory')
        .insert([newItem]);

      if (inventoryError) {
        throw new Error('Failed to add inventory item: ' + inventoryError.message);
      }

      // Get the latest itemid based on datecreated
      const { data: latestItem, error: fetchError } = await supabase
        .from('inventory')
        .select('itemid')
        .eq('name', itemDetails.name)
        .eq('employeecreated', userData.username)
        .order('datecreated', { ascending: false })
        .limit(1);

      if (fetchError || !latestItem || latestItem.length === 0) {
        throw new Error('Failed to retrieve the newly created item ID');
      }

      // Get the generated itemid from the latest item
      const generatedItemId = latestItem[0].itemid;

      // Now insert the booking with the referenced itemid
      const bookingData = {
        ...form,
        itemid: generatedItemId
      };

      const { error: bookingError } = await supabase
        .from('booking')
        .insert([bookingData]);
      
      if (bookingError) {
        throw new Error('Failed to add booking: ' + bookingError.message);
      }

      setLoading(false);
      window.alert('Booking added successfully!');

      // Reset form and item details
      setForm({
        customername: '',
        phoneno: '',
        pickupdate: '',
        dropdate: getCurrentDate(),
        description: '',
        notes: '',
        employeecreated: userData.username,
        status: 'open',
      });
      setItemDetails({
        name: '',
        type: 'emas',
        purity: '',
        weight: '0.00',
        makingcharges: '0.00',
        status: 'reserved'
      });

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

        {/* Item Details Panel */}
        <div className="bg-yellow-600 text-white pl-4 py-3 rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            {/* Item Name */}
            <div className="">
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
            
            {/* Item Type */}
            <div className="">
              <label className="block text-gray-600 mb-1">Type</label>
              <select
                name="type"
                value={itemDetails.type}
                onChange={handleItemDetailsChange}
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
              >
                <option value="emas">EMAS</option>
                <option value="perak">PERAK</option>
                <option value="suasa">SUASA</option>
                <option value="emas second">EMAS SECOND</option>
              </select>
            </div>
            
            {/* Purity */}
            <div className="">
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
            
            {/* Weight */}
            <div className="">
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
            
            {/* Making Charges */}
            <div className="">
              <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
              <input
                type="number"
                name="makingcharges"
                value={itemDetails.makingcharges}
                onChange={handleItemDetailsChange}
                step="0.01"
                required
                className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none"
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