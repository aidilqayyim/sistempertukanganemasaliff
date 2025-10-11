import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import PaymentSummary from './PaymentSummary';

const TransactionDetails = () => {
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  const search = new URLSearchParams(useLocation().search);
  const refno = search.get("RefNo");

  const navigate = useNavigate();

  // Fetch transaction data
  useEffect(() => {
    if (!refno) return;

    const getData = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('transaction')
        .select('*, inventory(*)')
        .ilike('refno', refno)
        .limit(1)
        .single();

      if (error) {
        setError(error.message);
      } else {
        setData(data);
        setEditData(JSON.parse(JSON.stringify(data)));
      }
      setLoading(false);
    };
    getData();
  }, [refno]);

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { error } = await supabase
        .from('goldprice_transaction')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
    };

    getGoldPrice();
  }, []);

  const handleEditToggle = () => {
    if (isEditMode) {
      setEditData(JSON.parse(JSON.stringify(data)));
    }
    setIsEditMode(!isEditMode);
  };

  // Updated Save function with item change logic
  const handleSave = async () => {
    const {
      customername,
      phoneno,
      inventory,
      refno
    } = editData;

    if (!customername || !phoneno || !inventory?.itemid) {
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
        // Check if previous item is used elsewhere
        const isPreviousItemUsed = await checkItemUsage(previousItemId, refno);
        
        if (!isPreviousItemUsed) {
          // Previous item is not used elsewhere, change status to available
          const { error: updatePreviousItemError } = await supabase
            .from('inventory')
            .update({ status: 'available' })
            .eq('itemid', previousItemId);

          if (updatePreviousItemError) {
            setError(updatePreviousItemError.message);
            setLoading(false);
            return;
          }
        }

        // Step 2: Handle new item status
        const isNewItemUsed = await checkItemUsage(newItemId, refno);
        
        if (!isNewItemUsed) {
          // New item is not used elsewhere, change status to reserved
          const { error: updateNewItemError } = await supabase
            .from('inventory')
            .update({ status: 'reserved' })
            .eq('itemid', newItemId);

          if (updateNewItemError) {
            setError(updateNewItemError.message);
            setLoading(false);
            return;
          }
        }
      }

      // Step 3: Update the transaction record
      const { error: transactionError } = await supabase
        .from('transaction')
        .update({
          customername,
          phoneno,
          itemid: inventory.itemid
        })
        .eq('refno', refno);

      if (transactionError) {
        setError(transactionError.message);
        setLoading(false);
        return;
      }

      // Step 4: Refresh transaction data
      const { data: updatedData, error: refreshError } = await supabase
        .from('transaction')
        .select('*, inventory(*)')
        .eq('refno', refno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        // Show appropriate success message
        if (itemHasChanged) {
          window.alert('Transaction updated successfully. Item statuses have been updated accordingly.');
        } else {
          window.alert('Transaction updated successfully.');
        }
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error updating transaction: ${error.message}`);
    }

    setLoading(false);
    window.location.reload();
  };

// Helper function to check if itemid is used in other tables (for transaction)
  const checkItemUsage = async (itemid, currentRefno) => {
    try {
      // Check in purchase table (exclude cancelled status)
      const { data: purchaseData, error: purchaseError } = await supabase
        .from('purchase')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (purchaseError) throw purchaseError;

      // Check in transaction table (excluding current transaction and cancelled status)
      const { data: transactionData, error: transactionError } = await supabase
        .from('transaction')
        .select('itemid, refno, status')
        .eq('itemid', itemid)
        .neq('refno', currentRefno)
        .neq('status', 'cancelled');

      if (transactionError) throw transactionError;

      // Check in booking_items for booknos with this itemid, then check status in booking table
      const { data: bookingItems, error: bookingItemsError } = await supabase
        .from('booking_items')
        .select('bookno')
        .eq('itemid', itemid);
      if (bookingItemsError) throw bookingItemsError;
      let bookingData = [];
      if (bookingItems && bookingItems.length > 0) {
        const booknos = bookingItems.map(bi => bi.bookno);
        const { data: bookings, error: bookingsError } = await supabase
          .from('booking')
          .select('bookno, status')
          .in('bookno', booknos)
          .neq('status', 'cancelled');
        if (bookingsError) throw bookingsError;
        bookingData = bookings;
      }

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

      // Return true if item is used in any other table/transaction (excluding cancelled)
      return (
        (purchaseData && purchaseData.length > 0) ||
        (transactionData && transactionData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (installmentData && installmentData.length > 0) ||
        (bulkOrderData && bulkOrderData.length > 0)
      );
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Updated Cancel Transaction function with item usage check
  const handleCancelTransaction = async () => {
    const confirmCancel = window.confirm("Are you sure you want to cancel this transaction?");
    if (!confirmCancel) return;

    setLoading(true);

    try {
      const { refno, inventory } = data;

      // Step 1: Update the transaction status to cancelled
      const { error: cancelError } = await supabase
        .from('transaction')
        .update({ status: 'cancelled' })
        .eq('refno', refno);

      if (cancelError) {
        setError(cancelError.message);
        setLoading(false);
        return;
      }

      // Step 2: Check if item is used elsewhere
      const isItemUsed = await checkItemUsage(inventory.itemid, refno);
      
      let inventoryStatus = inventory.status; // Keep current status by default
      
      if (!isItemUsed) {
        // Item is not used elsewhere, change status to available
        inventoryStatus = 'available';
        
        const { error: updateInventoryError } = await supabase
          .from('inventory')
          .update({ status: inventoryStatus })
          .eq('itemid', inventory.itemid);

        if (updateInventoryError) {
          setError(updateInventoryError.message);
          setLoading(false);
          return;
        }
      }

      // Step 3: Refresh transaction data
      const { data: updatedData, error: refreshError } = await supabase
        .from('transaction')
        .select('*, inventory(*)')
        .eq('refno', refno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        const statusMessage = isItemUsed 
          ? 'Transaction has been cancelled. Item status remains unchanged as it is used elsewhere.'
          : 'Transaction has been cancelled and item is now available.';
        
        window.alert(statusMessage);

        navigate('/transaction/transactionListing');
        return;
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error cancelling transaction: ${error.message}`);
    }

    setLoading(false);
    window.location.reload();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name in editData.inventory) {
      setEditData(prev => ({
        ...prev,
        inventory: { ...prev.inventory, [name]: value }
      }));
    } else {
      setEditData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup',
      'SearchPopup',
      'width=1100,height=600,resizable=yes,scrollbars=yes'
    );
  };

  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data?.selectedItem && isEditMode) {

        const { data: inventoryData, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('itemid', event.data.selectedItem)
          .single();

        if (error) {
          setError(error.message);
          return;
        }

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

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className='text-gray-600 text-sm p-6'>Loading...</div>;
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading transaction details</div>;

  const formData = isEditMode ? editData : data;

  return (
    <div className='px-4 py-2'>
      <div className='flex items-center justify-between mb-4'>
        <h1 className='text-2xl font-semibold text-gray-700'>Transaction Details</h1>
        <div className='text-5xl font-bold text-red-500'>{formData.refno}</div>
      </div>

      <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
        <h1 className='font-semibold'>Transaction Information</h1>
        <div className='space-x-2'>
          {isEditMode && (
            <>
              {formData.status?.toLowerCase() === 'open' && (
                <button
                  onClick={handleCancelTransaction}
                  disabled={loading}
                  className='bg-red-600 hover:bg-red-800 duration-100 text-white px-4 py-1 rounded text-sm'
                >
                  {loading ? 'Cancelling...' : 'Cancel Transaction'}
                </button>
              )}
            </>
          )}
          <button
            onClick={handleEditToggle}
            disabled={formData.status?.toLowerCase() !== 'open'}
            className={`px-4 py-1 rounded text-sm text-white bg-gray-800 hover:bg-gray-900 duration-100 ${
              formData.status?.toLowerCase() !== 'open'
                ? 'opacity-50 cursor-not-allowed'
                : ''
            }`}
          >
            {isEditMode ? 'Cancel' : 'Settings'}
          </button>
          {isEditMode && (
            <button onClick={handleSave} disabled={loading} className='bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm'>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]'>
        <div className='grid grid-cols-2 gap-x-6 gap-y-2'>
          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Name</label>
              <input 
                type='text'
                name='customername'
                value={formData.customername}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={50}
                className={isEditMode ? "border border-gray-300 px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>

            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Tel. No</label>
              <input 
                type='text'
                name='phoneno'
                value={formData.phoneno}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={15}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>
          </div>

          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Reference No</label>
              <input 
                type='text'
                name='refno'
                value={formData.refno}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Timestamp</label>
              <input 
                type='text'
                name='date'
                value={formData.date
                        ? new Date(formData.date)
                            .toLocaleString('en-MY', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })
                            .replace(',', '')
                        : '-'}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Created By</label>
              <input 
                type='text'
                name='employeecreated'
                value={formData.employeecreated}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
          </div>
        </div>
      </div>

      <div className='bg-yellow-600 text-white pl-4 py-3 rounded-t-md'>
        <h1 className='font-semibold'>Item Information and Payment Summary</h1>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
        <div className='flex space-x-5'>
          {/* Item Information Section */}
          <div className='bg-white rounded-md shadow-md mb-6 text-sm w-[55%]'>
            <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
              <h1 className='font-semibold'>Item Information</h1>
            </div>
            <div className='px-7 py-4 text-[12.5px]'>
              <div className='flex justify-between items-center gap-x-4'>
                <div>
                  <label className="block text-gray-600 mb-1">Item ID</label>
                  <div className="flex">
                    <input
                      type="text"
                      value={formData.inventory.itemid}
                      readOnly
                      className={isEditMode ? "border border-gray-300 rounded-l pl-3 py-2 w-36 bg-white focus:outline-none uppercase" : "border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase" }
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
                <div>
                  <label className="block text-gray-600 mb-1">Type</label>
                  <input
                    type="text"
                    value={formData.inventory.type}
                    readOnly
                    className="border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase"
                  />
                </div>
              </div>

              <label className="block text-gray-600 mb-1 mt-4">Item Name</label>
              <input
                type="text"
                value={formData.inventory.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            <div className='flex justify-between items-center space-x-3'>
              <div>
                <label className="block text-gray-600 mb-1">Purity</label>
                <input
                  type="text"
                  value={formData.inventory.purity}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-[90%] bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Weight (g)</label>
                <input
                  type="text"
                  value={formData.inventory.weight}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-[90%] bg-gray-50 focus:outline-none uppercase"
                />
              </div>
            </div>
              <label className="block text-gray-600 mb-1 mt-4">Created By</label>
              <input
                type="text"
                value={formData.inventory.employeecreated}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            </div>
          </div>
          <PaymentSummary isDisabled={isEditMode} />
        </div>    
      </div>
    </div>
  );
};

export default TransactionDetails;