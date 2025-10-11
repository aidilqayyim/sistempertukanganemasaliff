import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import PaymentSummary from '../booking/PaymentSummary';

const BookingDetails = () => {
  const [data, setData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]); // For booking_items with inventory

  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  const navigate = useNavigate();

  useEffect(() => {
    if (!bookno) return;

    const getData = async () => {
      setLoading(true);
      // Fetch booking main data
      const { data: bookingData, error: bookingError } = await supabase
        .from('booking')
        .select('*')
        .ilike('bookno', bookno)
        .limit(1)
        .single();

      if (bookingError) {
        setError(bookingError.message);
        setLoading(false);
        return;
      }

      // Fetch booking_items and join inventory
      const { data: itemsData, error: itemsError } = await supabase
        .from('booking_items')
        .select('*, inventory(*)')
        .eq('bookno', bookno);

      if (itemsError) {
        setError(itemsError.message);
        setLoading(false);
        return;
      }

      setData(bookingData);
      setEditData(JSON.parse(JSON.stringify(bookingData)));
      setItems(itemsData || []);
      setLoading(false);
    };

    getData();
  }, [bookno]);

  // Listen for selected item from popup
  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data?.selectedItem && isEditMode) {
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
        // Add the selected item to editData.items if not already present
        setEditData(prev => {
          const exists = prev.items?.some(i => i.itemid === event.data.selectedItem);
          if (exists) return prev;
          const newItem = {
            itemid: event.data.selectedItem,
            description: '',
            ...inventoryData
          };
          return {
            ...prev,
            items: [...(prev.items || []), newItem]
          };
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEditMode]);

  const handleEditToggle = () => {
    if (isEditMode) {
      // If we're exiting edit mode without saving, reset the form
      setEditData(JSON.parse(JSON.stringify(data)));
    } else {
      // When entering edit mode, set editData.items to a copy of items
      setEditData(prev => ({
        ...prev,
        items: items.map(i => ({
          ...i,
          ...(i.inventory || {})
        }))
      }));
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
      
      // Check in installments table (exclude cancelled status)
      const { data: installmentData, error: installmentError } = await supabase
        .from('installments')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');
      
      if (installmentError) throw installmentError;

      // Check in bulk orders (exclude cancelled status)
      const { data: bulkOrderData, error: bulkOrderError } = await supabase
        .from('bulkorder_items')
        .select('itemid, bulkno, bulkorder!inner(status)')
        .eq('itemid', itemid)
        .neq('bulkorder.status', 'cancelled');

      if (bulkOrderError) throw bulkOrderError;
      
      // Check if item is used in any other table/booking (excluding cancelled)
      const isUsed = (
        (transactionData && transactionData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (installmentData && installmentData.length > 0) ||
        (bulkOrderData && bulkOrderData.length > 0)
      );

      // NEW LOGIC: Check if all usages have "open" status
      const allStatuses = [
        ...(transactionData || []).map(item => item.status),
        ...(bookingData || []).map(item => item.status),
        ...(installmentData || []).map(item => item.status),
        ...(bulkOrderData || []).map(item => item.bulkorder.status)
      ];

      const allStatusesAreOpen = allStatuses.length > 0 && allStatuses.every(status => status.toLowerCase() === 'open');

      return {
        isUsed,
        allStatusesAreOpen,
        statusCounts: {
          transaction: transactionData?.length || 0,
          booking: bookingData?.length || 0,
          installments: installmentData?.length || 0,
          bulkorders: bulkOrderData?.length || 0
        }
      };
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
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
    bookno
  } = editData;

  // Check required fields
  if (!customername || !phoneno || !pickupdate || !dropdate || !status) {
    window.alert("Please fill in all required fields.");
    return;
  }

  setLoading(true);

  try {
    // Step 1: Handle item add/remove in booking_items
    // Get original and edited items
    const originalItems = (items || []).map(i => ({ itemid: i.itemid, description: i.description }));
    const editedItems = (editData.items || []).map(i => ({ itemid: i.itemid, description: i.description }));

    // Find removed items (in original, not in edited)
    const removedItems = originalItems.filter(oi => !editedItems.some(ei => ei.itemid === oi.itemid));
    // Find added items (in edited, not in original)
    const addedItems = editedItems.filter(ei => !originalItems.some(oi => oi.itemid === ei.itemid));

    // Remove deleted items from booking_items and update inventory status if needed
    for (const rem of removedItems) {
      await supabase
        .from('booking_items')
        .delete()
        .eq('bookno', bookno)
        .eq('itemid', rem.itemid);

      // Check if itemid is used in other booking_items
      const { data: otherRows, error: otherRowsError } = await supabase
        .from('booking_items')
        .select('bookno')
        .eq('itemid', rem.itemid)
        .neq('bookno', bookno);
      if (otherRowsError) {
        setError(otherRowsError.message);
        setLoading(false);
        return;
      }
      if (!otherRows || otherRows.length === 0) {
        // Not used elsewhere, set to available
        await supabase
          .from('inventory')
          .update({ status: 'available' })
          .eq('itemid', rem.itemid);
      } else {
        // Used elsewhere, check all other bookings' status
        let allCancelled = true;
        for (const row of otherRows) {
          const { data: bookingRow, error: bookingRowError } = await supabase
            .from('booking')
            .select('status')
            .eq('bookno', row.bookno)
            .single();
          if (bookingRowError) {
            setError(bookingRowError.message);
            setLoading(false);
            return;
          }
          const status = bookingRow?.status?.toLowerCase();
          if (status === 'open' || status === 'pending' || status === 'closed') {
            allCancelled = false;
            break;
          }
        }
        if (allCancelled) {
          await supabase
            .from('inventory')
            .update({ status: 'available' })
            .eq('itemid', rem.itemid);
        }
      }
    }

    // Add new items to booking_items
    for (const add of addedItems) {
      await supabase
        .from('booking_items')
        .insert({
          bookno,
          itemid: add.itemid,
          description: add.description || ''
        });

      // Check inventory status and update if needed
      const { data: inventoryRow, error: inventoryError } = await supabase
        .from('inventory')
        .select('status')
        .eq('itemid', add.itemid)
        .single();
      if (inventoryError) {
        setError(inventoryError.message);
        setLoading(false);
        return;
      }
      const status = inventoryRow?.status?.toLowerCase();
      if (status === 'available') {
        // Set to reserved
        const { error: updateError } = await supabase
          .from('inventory')
          .update({ status: 'reserved' })
          .eq('itemid', add.itemid);
        if (updateError) {
          setError(updateError.message);
          setLoading(false);
          return;
        }
      }
      // If status is 'sold' or 'reserved', do nothing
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
        status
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
      .select('*')
      .eq('bookno', bookno)
      .single();

    // Also refresh items
    const { data: updatedItems, error: updatedItemsError } = await supabase
      .from('booking_items')
      .select('*, inventory(*)')
      .eq('bookno', bookno);

    if (refreshError || updatedItemsError) {
      setError(refreshError?.message || updatedItemsError?.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      setItems(updatedItems || []);
      setIsEditMode(false);
      window.alert('Booking updated successfully.');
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

  const { bookno } = formData;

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

    // Step 2: Get all itemids from booking_items for this booking
    const { data: bookingItems, error: bookingItemsError } = await supabase
      .from('booking_items')
      .select('itemid')
      .eq('bookno', bookno);
    if (bookingItemsError) {
      setError(bookingItemsError.message);
      setLoading(false);
      return;
    }
    const itemIds = (bookingItems || []).map(i => i.itemid);

    // Step 3: For each itemid, check if it is used in other bookings (open, closed, pending)
    if (itemIds.length > 0) {
      let availableIds = [];
      for (const itemid of itemIds) {
        // Find other bookings for this itemid (excluding this booking)
        const { data: otherBookings, error: otherBookingsError } = await supabase
          .from('booking_items')
          .select('bookno')
          .eq('itemid', itemid)
          .neq('bookno', bookno);
        if (otherBookingsError) {
          setError(otherBookingsError.message);
          setLoading(false);
          return;
        }
        let usedInActiveBooking = false;
        if (otherBookings && otherBookings.length > 0) {
          // For each other booking, check its status
          for (const ob of otherBookings) {
            const { data: bookingRow, error: bookingRowError } = await supabase
              .from('booking')
              .select('status')
              .eq('bookno', ob.bookno)
              .single();
            if (bookingRowError) {
              setError(bookingRowError.message);
              setLoading(false);
              return;
            }
            const status = bookingRow?.status?.toLowerCase();
            if (status === 'open' || status === 'closed' || status === 'pending') {
              usedInActiveBooking = true;
              break;
            }
          }
        }
        if (!usedInActiveBooking) {
          // Not used in any active booking, set to available
          availableIds.push(itemid);
        }
        // else: used in other active booking, do not change status
      }
      // Update only those itemids to available
      if (availableIds.length > 0) {
        const { error: updateInventoryError } = await supabase
          .from('inventory')
          .update({ status: 'available' })
          .in('itemid', availableIds);
        if (updateInventoryError) {
          console.error('Error updating inventory status:', updateInventoryError);
          window.alert(`Error updating inventory status: ${updateInventoryError.message}`);
          setLoading(false);
          return;
        }
      }
    }

    // Step 4: Refresh booking data (no inventory join, booking has no direct inventory relation)
    const { data: updatedData, error: refreshError } = await supabase
      .from('booking')
      .select('*')
      .eq('bookno', bookno)
      .single();

    if (refreshError) {
      setError(refreshError.message);
    } else {
      setData(updatedData);
      setEditData(JSON.parse(JSON.stringify(updatedData)));
      window.alert('Booking has been cancelled and all item statuses updated.');
      navigate(-1);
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
  window.open(`/booking/bookingDetails/printBooking1?bookingNo=${bookno}`, '_blank','noopener','noreferrer');
  
};

const handlePrintStoreReceipt = () => {
  if (!data || !data.bookno) {
    window.alert('Booking data not loaded yet. Please wait and try again.');
    return;
  }
  
  // Open the print page in a new window without blocking the main window
  window.open(`/booking/bookingDetails/printBooking2?bookingNo=${bookno}`, '_blank','noopener','noreferrer');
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
        <div className='space-x-2'>
          {isEditMode ? (
            <button
              onClick={handleCancelBooking}
                className='bg-red-600 hover:bg-red-800 duration-100 text-white px-4 py-1 rounded text-sm'
              >
                {loading ? 'Cancelling...' : 'Cancel Booking'}
            </button>
          ) : ('')}
          <button 
            onClick={handleEditToggle}
            className={`px-4 py-1 rounded text-sm text-white bg-gray-800 hover:bg-gray-900 duration-100 ${
              formData.status?.toLowerCase() === 'closed' || formData.status?.toLowerCase() === 'cancelled'
                ? 'opacity-50 cursor-not-allowed'
                : ''
            }`}
            disabled={['cancelled', 'closed'].includes(formData.status.toLowerCase())}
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
                maxLength={50}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase" }
                required
              />
            </div>
            
            <div className="mb-3">
              <label className="block text-gray-600 mb-1">Tel. No</label>
              <input
                type="text"
                name="phoneno"
                value={formData.phoneno}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={15}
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
                maxLength={100}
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
                <input
                  type="text"
                  value={formData.status}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                />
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
            maxLength={100}
            className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none h-20 uppercase" : "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none bg-gray-50 h-20 uppercase" }
          />
        </div>
      </div>

      {/* Print Receipt Panel */}
      { formData.status.toLowerCase() !== 'cancelled' && (
      <>
        <div className="bg-yellow-600 text-white pl-4 py-3 rounded-t-md">
          <h2 className="font-semibold">Print Receipt</h2>
        </div>
        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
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
          </div>
        </div>
      </>
      )}


      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
        <div className='flex space-x-5'>
          {/* Item Information Section (Table) */}
          <div className='bg-white rounded-md shadow-md mb-6 text-sm w-[70%]'>
            <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
              <h1 className='font-semibold'>Item Information ({(isEditMode ? (editData.items?.length || 0) : items.length)} item{(isEditMode ? (editData.items?.length || 0) : items.length) !== 1 ? 's' : ''})</h1>
              {isEditMode && (
                <button
                  className='bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-xs ml-2'
                  onClick={() => {
                    window.open('/inventory/itemPopup', 'SearchPopup', 'width=1100,height=600,resizable=yes,scrollbars=yes');
                  }}
                >
                  + Add Item
                </button>
              )}
            </div>
            <div className='px-3 py-4'>
              {(isEditMode ? (editData.items?.length || 0) : items.length) > 0 ? (
                <div className="overflow-x-auto max-h-96">
                  <table className="min-w-full border-collapse border border-gray-300">
                    <thead>
                      <tr className="bg-gray-100 text-[11px] text-center">
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Item ID</th>
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Type</th>
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Name</th>
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Purity</th>
                        <th className="border border-gray-300 px-0 py-2 font-semibold text-gray-700">Weight (g)</th>
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Description</th>
                        {isEditMode && <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {(isEditMode ? editData.items : items).map((item, index) => (
                        <tr key={item.itemid} className="hover:bg-gray-50 text-xs">
                          <td className="border border-gray-300 px-1 py-2 uppercase">{item.inventory?.itemid || item.itemid || '-'}</td>
                          <td className="border border-gray-300 px-1 py-2 uppercase">{item.inventory?.type || item.type || '-'}</td>
                          <td className="border border-gray-300 px-1 py-2 uppercase">{item.inventory?.name || item.name || '-'}</td>
                          <td className="border border-gray-300 px-1 py-2 uppercase text-center">{item.inventory?.purity || item.purity || '-'}</td>
                          <td className="border border-gray-300 px-0 py-2 text-center">{item.inventory?.weight || item.weight || '-'}</td>
                          <td className="border border-gray-300 px-1 py-2 uppercase">
                            {isEditMode ? (
                              <input
                                type="text"
                                value={item.description || ''}
                                onChange={e => {
                                  const newItems = [...editData.items];
                                  newItems[index].description = e.target.value;
                                  setEditData(prev => ({ ...prev, items: newItems }));
                                }}
                                className="border border-gray-300 rounded px-2 py-1 w-full text-xs"
                              />
                            ) : (
                              item.description || '-'
                            )}
                          </td>
                          {isEditMode && (
                            <td className="border border-gray-300 px-1 py-2 text-center">
                              <button
                                className="bg-red-500 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
                                onClick={() => {
                                  const newItems = editData.items.filter((it, idx) => idx !== index);
                                  setEditData(prev => ({ ...prev, items: newItems }));
                                }}
                              >Remove</button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">No items found in this booking</div>
              )}
            </div>
          </div>
          <PaymentSummary isDisabled={isEditMode} />
        </div>    
      </div>

    </div>
  );
};

export default BookingDetails;