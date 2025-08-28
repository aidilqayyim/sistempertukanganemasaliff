import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const BookingDetails = () => {
  const [data, setData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [itemSearch, setItemSearch] = useState('');

  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  const navigate = useNavigate();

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
      '/inventory/itemPopup',
      'SearchPopup',
      'width=1100,height=600,resizable=yes,scrollbars=yes'
    );
  };

  // Enhanced helper function to check item usage and handle status logic
  const checkItemUsageAndStatus = async (itemid, currentBookno) => {
    try {
      // Check in purchase table (exclude cancelled status)
      const { data: purchaseData, error: purchaseError } = await supabase
        .from('purchase')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');
      
      if (purchaseError) throw purchaseError;
      
      // Check in transaction table (exclude cancelled status)
      const { data: transactionData, error: transactionError } = await supabase
        .from('transaction')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');
      
      if (transactionError) throw transactionError;
      
      // Check in booking table (excluding current booking and cancelled status)
      const { data: bookingData, error: bookingError } = await supabase
        .from('booking')
        .select('itemid, bookno, status')
        .eq('itemid', itemid)
        .neq('bookno', currentBookno)
        .neq('status', 'cancelled');
      
      if (bookingError) throw bookingError;
      
      // Check if item is used in any other table/booking (excluding cancelled)
      const isUsed = (
        (purchaseData && purchaseData.length > 0) ||
        (transactionData && transactionData.length > 0) ||
        (bookingData && bookingData.length > 0)
      );

      // NEW LOGIC: Check if all usages have "open" status
      const allStatuses = [
        ...(purchaseData || []).map(item => item.status),
        ...(transactionData || []).map(item => item.status),
        ...(bookingData || []).map(item => item.status)
      ];

      const allStatusesAreOpen = allStatuses.length > 0 && allStatuses.every(status => status.toLowerCase() === 'open');

      return {
        isUsed,
        allStatusesAreOpen,
        statusCounts: {
          purchase: purchaseData?.length || 0,
          transaction: transactionData?.length || 0,
          booking: bookingData?.length || 0
        }
      };
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Legacy function for backward compatibility
  const checkItemUsage = async (itemid, currentBookno) => {
    const result = await checkItemUsageAndStatus(itemid, currentBookno);
    return result.isUsed;
  };

  // Enhanced function to update inventory status based on usage
  const updateInventoryStatus = async (itemid, targetStatus, currentBookno) => {
    try {
      const usageInfo = await checkItemUsageAndStatus(itemid, currentBookno);
      
      let finalStatus = targetStatus;
      
      // If all other usages are "open", set status to "reserved"
      if (usageInfo.allStatusesAreOpen) {
        finalStatus = 'reserved';
      } else if (!usageInfo.isUsed && targetStatus === 'available') {
        // Item not used elsewhere, can set to available
        finalStatus = 'available';
      } else if (usageInfo.isUsed) {
        // Item is used elsewhere, don't change status
        return { success: true, statusChanged: false, finalStatus: null };
      }

      const { error: updateError } = await supabase
        .from('inventory')
        .update({ status: finalStatus })
        .eq('itemid', itemid);

      if (updateError) throw updateError;

      return { 
        success: true, 
        statusChanged: true, 
        finalStatus,
        reason: usageInfo.allStatusesAreOpen ? 'All related records have open status' : 'Normal status update'
      };

    } catch (error) {
      console.error('Error updating inventory status:', error);
      throw error;
    }
  };

const handleSave = async () => {
  const {
    customername,
    phoneno,
    pickupdate,
    dropdate,
    description,
    notes,
    status,
    inventory,
    bookno
  } = editData;

  // Check required fields
  if (!customername || !phoneno || !pickupdate || !dropdate || !status || !inventory?.itemid) {
    window.alert("Please fill in all required fields including item selection.");
    return;
  }

  setLoading(true);

  try {
    // Check if the item has changed
    const previousItemId = data.inventory.itemid;
    const newItemId = inventory.itemid;
    const itemHasChanged = previousItemId !== newItemId;

    // Step 1: Handle previous item status if item changed
    if (itemHasChanged) {
      // Update previous item status
      const previousResult = await updateInventoryStatus(previousItemId, 'available', bookno);
      
      // Update new item status
      const newResult = await updateInventoryStatus(newItemId, 'reserved', bookno);
    }

    // Step 2: Update the booking record
    const { error: bookingError } = await supabase
      .from('booking')
      .update({
        customername,
        phoneno,
        pickupdate,
        dropdate,
        description,
        notes,
        status,
        itemid: inventory.itemid
      })
      .eq('bookno', bookno);

    if (bookingError) {
      setError(bookingError.message);
      setLoading(false);
      return;
    }

    // Step 3: Refresh booking data
    const { data: updatedData, error: refreshError } = await supabase
      .from('booking')
      .select('*, inventory(*)')
      .eq('bookno', bookno)
      .single();

    if (refreshError) {
      setError(refreshError.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      setIsEditMode(false);
      
      // Show appropriate success message
      if (itemHasChanged) {
        window.alert('Booking updated successfully. Item statuses have been updated accordingly.');
      } else {
        window.alert('Booking updated successfully.');
      }
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

const handleCompleteBooking = async () => {
  const confirmed = window.confirm("Are you sure you want to complete this booking?");
  if (!confirmed) return;

  setLoading(true);

  const { bookno, inventory } = formData;

  try {
    // Step 1: Update the booking status
    const { error: updateBookingError } = await supabase
      .from('booking')
      .update({ status: 'completed' })
      .eq('bookno', bookno);

    if (updateBookingError) {
      setError(updateBookingError.message);
      setLoading(false);
      return;
    }

    // Step 2: Update the inventory status to "sold"
    const { error: updateInventoryError } = await supabase
      .from('inventory')
      .update({ status: 'sold' })
      .eq('itemid', inventory.itemid);

    if (updateInventoryError) {
      setError(updateInventoryError.message);
      setLoading(false);
      return;
    }

    // Step 3: Refresh booking data
    const { data: updatedData, error: refreshError } = await supabase
      .from('booking')
      .select('*, inventory(*)')
      .eq('bookno', bookno)
      .single();

    if (refreshError) {
      setError(refreshError.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      window.alert('Booking has been completed and item marked as sold.');
      navigate(-1);
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

const handleCancelBooking = async () => {
  const confirmed = window.confirm("Are you sure you want to cancel this booking?");
  if (!confirmed) return;

  setLoading(true);

  const { bookno, inventory } = formData;

  try {
    // Step 1: Update the booking status
    const { error: updateBookingError } = await supabase
      .from('booking')
      .update({ status: 'cancelled' })
      .eq('bookno', bookno);

    if (updateBookingError) {
      setError(updateBookingError.message);
      setLoading(false);
      return;
    }

    // Step 2: Update inventory status based on usage
    const result = await updateInventoryStatus(inventory.itemid, 'available', bookno);
    
    // Step 3: Refresh booking data
    const { data: updatedData, error: refreshError } = await supabase
      .from('booking')
      .select('*, inventory(*)')
      .eq('bookno', bookno)
      .single();

    if (refreshError) {
      setError(refreshError.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      
      let statusMessage = 'Booking has been cancelled.';
      if (result.statusChanged) {
        statusMessage += ` Item status updated to ${result.finalStatus}.`;
        if (result.reason) {
          statusMessage += ` (${result.reason})`;
        }
      }
      
      window.alert(statusMessage);
      navigate(-1);
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

const handleReopenBooking = async () => {
  const confirmed = window.confirm("Are you sure you want to reopen this completed booking? This will change the status back to 'in repair'.");
  if (!confirmed) return;

  setLoading(true);

  const { bookno, inventory } = formData;

  try {
    // Step 1: Update the booking status from 'completed' back to 'in repair'
    const { error: updateBookingError } = await supabase
      .from('booking')
      .update({ status: 'in repair' })
      .eq('bookno', bookno);

    if (updateBookingError) {
      setError(updateBookingError.message);
      setLoading(false);
      return;
    }

    // Step 2: Update inventory status based on usage
    const result = await updateInventoryStatus(inventory.itemid, 'reserved', bookno);

    // Step 3: Refresh booking data
    const { data: updatedData, error: refreshError } = await supabase
      .from('booking')
      .select('*, inventory(*)')
      .eq('bookno', bookno)
      .single();

    if (refreshError) {
      setError(refreshError.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      
      let statusMessage = 'Booking has been reopened and is now back in repair status.';
      if (result.statusChanged) {
        statusMessage += ` Item status updated to ${result.finalStatus}.`;
        if (result.reason) {
          statusMessage += ` (${result.reason})`;
        }
      }
      
      window.alert(statusMessage);
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

// Print receipt functions
const handlePrintCustomerReceipt = () => {
  if (!data || !data.bookno) {
    window.alert('Booking data not loaded yet. Please wait and try again.');
    return;
  }
  
  // Open the print page in a new window without blocking the main window
  window.open(`/booking/bookingDetails/printBooking1?bookingNo=${bookno}`, '_blank');
  
};

const handlePrintStoreReceipt = () => {
  if (!data || !data.bookno) {
    window.alert('Booking data not loaded yet. Please wait and try again.');
    return;
  }
  
  // Open the print page in a new window without blocking the main window
  window.open(`/booking/bookingDetails/printBooking2?bookingNo=${bookno}`, '_blank');
  };

const handlePrintCompletionReceipt = () => {
  if (!data || !data.bookno) {
    window.alert('Booking data not loaded yet. Please wait and try again.');
    return;
  }
  
  // Open the print page in a new window without blocking the main window
  window.open(`/booking/bookingDetails/printBooking3?bookingNo=${bookno}`, '_blank');
  
};

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className="text-gray-600 text-sm p-6">Loading...</div>;
  if (!data) return <div className="text-gray-600 text-sm p-6">Loading booking details...</div>;

  // Form data to render (use editData in edit mode, otherwise use data)
  const formData = isEditMode ? editData : data;

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">
        Booking Details
        </h1>
        <div className="text-5xl font-bold text-red-500">{formData.bookno}</div>
      </div>

      {/* Main Information Panel */}
      <div className="bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md">
        <h2 className="font-semibold">Booking Information</h2>
        <div>
          <button 
            onClick={handleEditToggle}
            className="bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm"
          >
            {isEditMode ? 'Cancel' : 'Settings'}
          </button>
          {isEditMode ? (
              <button onClick={handleSave} disabled={loading} className='bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm ml-2'>{loading ? 'Saving...' : 'Save Changes'}</button>
            ) : ('')}
        </div>
      </div>

      {/* Booking Details Form */}
      <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-2">
          {/* Left Column */}
          <div>
            <div className="mb-3">
              <label className="block text-gray-600 mb-1">Name</label>
              <input
                type="text"
                name="customername"
                value={formData.customername}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
                required
              />
            </div>
            
            <div className="mb-3">
              <label className="block text-gray-600 mb-1">Tel. No</label>
              <input
                type="number"
                name="phoneno"
                value={formData.phoneno}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
                required
              />
            </div>
            
            <div className="mb-0">
              <label className="block text-gray-600 mb-1">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
              />
            </div>
          </div>
          
          {/* Right Column */}
          <div>
            <div className="mb-3">
              <label className="block text-gray-600 mb-1">Booking No</label>
              <input
                type="text"
                value={formData.bookno}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                required
              />
            </div>
            
            <div className="mb-3 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-600 mb-1">Pickup Date</label>
                <input
                  type="date"
                  name="pickupdate"
                  value={formData.pickupdate}
                  onChange={(e) => handleInputChange(e)}
                  readOnly={!isEditMode}
                  className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase cursor-pointer" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
                  required
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Drop Date</label>
                <input
                  type="date"
                  name="dropdate"
                  value={formData.dropdate}
                  onChange={(e) => handleInputChange(e)}
                  readOnly={!isEditMode}
                  className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase cursor-pointer" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
                  required
                />
              </div>
            </div>
            
            <div className="mb-0">
              <label className="block text-gray-600 mb-1">Status</label>
              {isEditMode ? (
                formData.status.toLowerCase() === 'in repair' ? (
                  <select
                    name="status"
                    value={formData.status}
                    onChange={(e) => handleInputChange(e)}
                    className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                  >
                    <option value="in repair">IN REPAIR</option>
                    <option value="cancelled">CANCELLED</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={formData.status}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                  />
                )
              ) : (
                <input
                  type="text"
                  value={formData.status}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                />
              )}
              <label className="block text-gray-600 mb-1 mt-3">Created By</label>
                <input
                  type="text"
                  value={formData.employeecreated}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                />
            </div>
          </div>
        </div>
        
        <div className="mt-2">
          <label className="block text-gray-600 mb-1">Notes</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={(e) => handleInputChange(e)}
            readOnly={!isEditMode}
            className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none h-20 uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 h-20 uppercase" }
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
                value={formData.inventory.itemid}
                readOnly
                className={isEditMode ? "border border-gray-300 rounded-l px-3 py-2 w-full bg-white focus:outline-none uppercase" : "border border-gray-300 rounded-l px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase" }
                required
              />
              {isEditMode && (
                <button 
                  onClick={handleSearchClick}
                  className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none uppercase"
                >
                  <Search size={18} />
                </button>
              )}
            </div>
          </div>
          
          {/* Item Name */}
          <div className="">
            <label className="block text-gray-600 mb-1">Item Name</label>
            <input
              type="text"
              value={formData.inventory.name}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>
          
          {/* Item Type */}
          <div className="">
            <label className="block text-gray-600 mb-1">Type</label>
            <input
              type="text"
              value={formData.inventory.type}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>
          
          {/* Purity */}
          <div className="">
            <label className="block text-gray-600 mb-1">Purity</label>
            <input
              type="text"
              value={formData.inventory.purity}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>
          
          {/* Weight */}
          <div className="mb-1">
            <label className="block text-gray-600 mb-1">Weight (g)</label>
            <input
              type="text"
              value={parseFloat(formData.inventory.weight).toFixed(2)}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>
          
          {/* Making Charges */}
          <div className="mb-1">
            <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
            <input
              type="text"
              value={parseFloat(formData.inventory.makingcharges).toFixed(2)}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>
          <div className="mb-3">
            <label className="block text-gray-600 mb-1">Created By</label>
            <input
              type="text"
              value={formData.inventory.employeecreated}
              readOnly
              className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
            />
          </div>

        </div>
      </div>
      

      {/* Print Receipt Panel */}

      { formData.status.toLowerCase() !== 'cancelled' && (
      <>
        <div className="bg-yellow-600 text-white pl-4 py-3 rounded-t-md">
          <h2 className="font-semibold">Print Receipt</h2>
        </div>
        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Customer's Receipt Button */}
            <button
              onClick={handlePrintCustomerReceipt}
              className="bg-blue-600 text-white px-4 py-3 rounded hover:bg-blue-700 transition duration-200 text-sm font-medium"
            >
              Customer's Receipt
            </button>
            
            {/* Store's Receipt Button */}
            <button
              onClick={handlePrintStoreReceipt}
              className="bg-green-600 text-white px-4 py-3 rounded hover:bg-green-700 transition duration-200 text-sm font-medium"
            >
              Store's Receipt
            </button>
            
            {/* Completion Receipt Button */}
            <button
              onClick={handlePrintCompletionReceipt}
              className="bg-gray-800 text-white px-4 py-3 rounded hover:bg-gray-900 transition duration-200 text-sm font-medium"
            >
              Completion Receipt
            </button>
          </div>
        </div>

        {/* Action Buttons Section */}
        <div className='flex justify-end'>
          {/* Buttons for "in repair" status */}
          {formData.status.toLowerCase() === 'in repair' && (
            <>
              <button
                onClick={handleCancelBooking}
                className="bg-red-500 text-white px-3 py-2 rounded hover:bg-red-800 transition duration-200 text-sm mr-3"
              >
                Cancel Booking
              </button>
              <button
                onClick={handleCompleteBooking}
                className="bg-gray-700 text-white px-3 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm"
              >
                Complete Booking
              </button>
            </>
          )}
          
          {/* NEW: Button for "completed" status - allows reopening */}
          {formData.status.toLowerCase() === 'completed' && (
            <button
              onClick={handleReopenBooking}
              className="bg-green-900 text-white px-3 py-2 rounded hover:bg-green-800 transition duration-200 text-sm"
            >
              Reopen Booking
            </button>
          )}
          
          {/* Note: No buttons shown for "cancelled" status as requested */}
        </div>
      </>
      )}
    </div>
  );
};

export default BookingDetails;