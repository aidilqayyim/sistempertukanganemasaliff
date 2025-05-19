import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';

const BookingDetails = () => {
  const [data, setData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [itemSearch, setItemSearch] = useState('');

  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  useEffect(() => {
    if (!bookno) return;

    const getData = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('booking')
        .select('*, inventory(*)')
        .ilike('bookno', bookno)
        .limit(1)
        .single();

      if (error) setError(error.message);
      else {
        setData(data);
        setEditData(JSON.parse(JSON.stringify(data))); // Create a deep copy for editing
        setItemSearch(data.inventory.itemid); // Initialize item search with current itemid
      }
      setLoading(false);
    };

    getData();
  }, [bookno]);

  // Listen for selected item from popup
  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data?.selectedItem && isEditMode) {
        setItemSearch(event.data.selectedItem);
        
        // Fetch the inventory data for the selected item
        const { data: inventoryData, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('itemid', event.data.selectedItem)
          .single();
        
        if (error) {
          setError(error.message);
          return;
        }
        
        // Update the editData with the new inventory information
        setEditData(prev => ({
          ...prev,
          itemid: event.data.selectedItem,
          inventory: inventoryData
        }));
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEditMode]);

  const handleEditToggle = () => {
    if (isEditMode) {
      // If we're exiting edit mode without saving, reset the form
      setEditData(JSON.parse(JSON.stringify(data)));
      setItemSearch(data.inventory.itemid);
    }
    setIsEditMode(!isEditMode);
  };

  const handleInputChange = (e, section = 'booking') => {
    const { name, value } = e.target;
    
    if (section === 'booking') {
      setEditData(prev => ({ ...prev, [name]: value }));
    } else if (section === 'inventory') {
      setEditData(prev => ({
        ...prev,
        inventory: { ...prev.inventory, [name]: value }
      }));
    }
  };

  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup', // Replace this with your actual route or URL
      'SearchPopup',
      'width=800,height=600,resizable=yes,scrollbars=yes'
    );
  };

  const handleSave = async () => {
    setLoading(true);
    
    // Update the booking record with the new item ID
    const { error: bookingError } = await supabase
      .from('booking')
      .update({
        customername: editData.customername,
        phoneno: editData.phoneno,
        pickupdate: editData.pickupdate,
        dropdate: editData.dropdate,
        description: editData.description,
        notes: editData.notes,
        status: editData.status,
        itemid: editData.inventory.itemid // Update the itemid in the booking table
      })
      .eq('bookno', editData.bookno);

    if (bookingError) {
      setError(bookingError.message);
    } else {
      // Refresh the data after successful update
      const { data: updatedData, error: refreshError } = await supabase
        .from('booking')
        .select('*, inventory(*)')
        .eq('bookno', editData.bookno)
        .single();
      
      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
      }
    }
    
    setLoading(false);
  };

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className="text-gray-600 text-sm p-6">Loading...</div>;
  if (!data) return <div className="text-gray-600 text-sm p-6">Loading booking details...</div>;

  // Form data to render (use editData in edit mode, otherwise use data)
  const formData = isEditMode ? editData : data;

  return (
    <div className="bg-white shadow-md rounded-xl overflow-hidden mb-8">
      {/* Header */}
      <div className="border-b bg-yellow-50 p-5 flex justify-between items-center">
        <h2 className="text-xl font-bold text-yellow-700">Booking Details</h2>
        <div className="text-sm text-yellow-800">
          {isEditMode ? 'Edit Mode' : 'View Mode'}
        </div>
      </div>
      
      {/* Booking Info */}
      <div className="px-10 py-6 grid grid-cols-2 gap-3 text-sm text-gray-700">
        {/* Booking ID - always read only */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Booking ID</label>
          <input
            type="text"
            value={formData.bookno}
            readOnly
            className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-50 focus:outline-none"
          />
        </div>
        
        {/* Drop Date */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Drop Date</label>
          <input
            type="date"
            name="dropdate"
            value={formData.dropdate}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>
        
        {/* Customer Name */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Customer Name</label>
          <input
            type="text"
            name="customername"
            value={formData.customername}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>
        
        {/* Pickup Date */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Pickup Date</label>
          <input
            type="date"
            name="pickupdate"
            value={formData.pickupdate}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>
        
        {/* Tel. No */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Tel. No</label>
          <input
            type="text"
            name="phoneno"
            value={formData.phoneno}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>
        
        {/* Status */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Status</label>
          {isEditMode ? (
            <select
              name="status"
              value={formData.status}
              onChange={(e) => handleInputChange(e)}
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
            >
              <option value="in repair">IN REPAIR</option>
              <option value="cancelled">CANCELLED</option>
            </select>
          ) : (
            <input
              type="text"
              value={formData.status}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-50 focus:outline-none"
            />
          )}
        </div>
        
        <div></div>
        {/* Created By - always read only */}
        <div className="flex items-center space-x-6">
          <label className="w-32 font-semibold text-gray-600">Created By</label>
          <input
            type="text"
            value={formData.employeecreated}
            readOnly
            className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-50 focus:outline-none"
          />
        </div>

        {/* Description */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-full min-h-[60px] text-xs ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>

        {/* Notes */}
        <div className="col-span-2 flex items-start space-x-6 mt-2">
          <label className="w-32 font-semibold text-gray-600 mt-2">Notes</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={`border border-gray-300 rounded px-3 py-2 w-full min-h-[80px] text-xs ${isEditMode ? 'bg-white' : 'bg-gray-50'} focus:outline-none`}
          />
        </div>
      </div>

      {/* Inventory Info */}
      <div className="px-10 pb-4 pt-6 bg-gray-50 border-t">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Item Details</h3>
        <div className="grid grid-cols-2 gap-4 text-sm text-gray-700">
          {/* Item ID - searchable when in edit mode */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Item ID</label>
            {isEditMode ? (
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={itemSearch}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-[250px] text-xs uppercase bg-gray-50 focus:outline-none"
                />
                <div onClick={handleSearchClick} className="border w-10 h-8 border-gray-300 rounded flex items-center justify-center py-1 px-2 cursor-pointer hover:bg-gray-100 duration-200">
                  <Search size={18} />
                </div>
              </div>
            ) : (
              <input
                type="text"
                value={formData.inventory.itemid}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-white focus:outline-none"
              />
            )}
          </div>
          
          {/* Making Charges */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Making Charges (RM)</label>
            <input
              type="number"
              name="makingcharges"
              step="0.01"
              value={parseFloat(formData.inventory.makingcharges).toFixed(2)}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase focus:outline-none bg-gray-50"
            />
          </div>
          
          {/* Item Name */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Item Name</label>
            <input
              type="text"
              name="name"
              value={formData.inventory.name}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>
          
          {/* Date Created - always read only */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Date Created</label>
            <input
              type="date"
              value={formData.inventory.datecreated}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>
          
          {/* Type */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Type</label>
            <input
              type="text"
              value={formData.inventory.type}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>
          
          {/* Created By - always read only */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Created By</label>
            <input
              type="text"
              value={formData.inventory.employeecreated}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>
          
          {/* Purity */}
          <div className="flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Purity</label>
            <input
              type="text"
              value={formData.inventory.purity}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>

          {/* Weight - full width */}
          <div className="col-span-2 flex items-center space-x-6">
            <label className="w-32 font-semibold text-gray-600">Weight (g)</label>
            <input
              type="number"
              name="weight"
              step="0.01"
              value={parseFloat(formData.inventory.weight).toFixed(2)}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-80 text-xs uppercase bg-gray-100 focus:outline-none"
            />
          </div>
        </div>
        <div className="col-span-2 mt-4 flex justify-end space-x-2">
          {isEditMode ? (
            <>
              <button
                onClick={handleEditToggle}
                className="bg-gray-500 text-white px-3 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={loading}
                className="bg-green-600 text-white px-3 py-2 rounded hover:bg-green-700 transition duration-200 text-sm"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          ) : (
            <button
              onClick={handleEditToggle}
              className="bg-gray-700 text-white px-3 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm"
            >
              Edit
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingDetails;