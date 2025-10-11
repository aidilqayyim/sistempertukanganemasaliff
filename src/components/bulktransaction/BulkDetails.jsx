import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import PaymentSummary from './PaymentSummary';

const BulkDetails = () => {
  const [data, setData] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  const search = new URLSearchParams(useLocation().search);
  const refno = search.get("bulkNo");

  const navigate = useNavigate();

  // Fetch bulk order data
  useEffect(() => {
    if (!refno) return;

    const getData = async () => {
      setLoading(true);

      // Get bulk order data
      const { data: bulkOrderData, error: bulkError } = await supabase
        .from('bulkorder')
        .select('*')
        .eq('bulkno', refno)
        .single();

      if (bulkError) {
        setError(bulkError.message);
        setLoading(false);
        return;
      }

      // Get items in bulk order
      const { data: itemsData, error: itemsError } = await supabase
        .from('bulkorder_items')
        .select('*, inventory(*)')
        .eq('bulkno', refno);

      if (itemsError) {
        setError(itemsError.message);
      } else {
        setData(bulkOrderData);
        setItems(itemsData || []);
        setEditData(JSON.parse(JSON.stringify(bulkOrderData)));
      }
      setLoading(false);
    };
    getData();
  }, [refno]);

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { error } = await supabase
        .from('goldprice_bulkorder')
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


  // Updated Save function for bulk order with inventory status logic
  const handleSave = async () => {
    const {
      customername,
      phoneno,
      bulkno
    } = editData;

    if (!customername || !phoneno) {
      window.alert("Please fill in all required fields.");
      return;
    }

    setLoading(true);

    try {
      // Step 1: Handle item add/remove in bulkorder_items
      const originalItems = (items || []).map(i => ({ itemid: i.itemid }));
      const editedItems = (editData.items || []).map(i => ({ itemid: i.itemid }));

      // Find removed items (in original, not in edited)
      const removedItems = originalItems.filter(oi => !editedItems.some(ei => ei.itemid === oi.itemid));
      // Find added items (in edited, not in original)
      const addedItems = editedItems.filter(ei => !originalItems.some(oi => oi.itemid === ei.itemid));

      // Remove deleted items from bulkorder_items and update inventory status if needed
      for (const rem of removedItems) {
        await supabase
          .from('bulkorder_items')
          .delete()
          .eq('bulkno', bulkno)
          .eq('itemid', rem.itemid);

        // Check if itemid is used in other bulkorder_items
        const { data: otherRows, error: otherRowsError } = await supabase
          .from('bulkorder_items')
          .select('bulkno')
          .eq('itemid', rem.itemid)
          .neq('bulkno', bulkno);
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
          // Used elsewhere, check all other bulkorders' status
          let allCancelled = true;
          for (const row of otherRows) {
            const { data: bulkRow, error: bulkRowError } = await supabase
              .from('bulkorder')
              .select('status')
              .eq('bulkno', row.bulkno)
              .single();
            if (bulkRowError) {
              setError(bulkRowError.message);
              setLoading(false);
              return;
            }
            const status = bulkRow?.status?.toLowerCase();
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

      // Add new items to bulkorder_items and update inventory status if needed
      for (const add of addedItems) {
        await supabase
          .from('bulkorder_items')
          .insert({
            bulkno,
            itemid: add.itemid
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

      // Step 2: Update the bulk order record
      const { error: bulkOrderError } = await supabase
        .from('bulkorder')
        .update({
          customername,
          phoneno
        })
        .eq('bulkno', bulkno);

      if (bulkOrderError) {
        setError(bulkOrderError.message);
        setLoading(false);
        return;
      }

      // Step 3: Refresh bulk order data
      const { data: updatedData, error: refreshError } = await supabase
        .from('bulkorder')
        .select('*')
        .eq('bulkno', bulkno)
        .single();

      // Also refresh items
      const { data: updatedItems, error: updatedItemsError } = await supabase
        .from('bulkorder_items')
        .select('*, inventory(*)')
        .eq('bulkno', bulkno);

      if (refreshError || updatedItemsError) {
        setError(refreshError?.message || updatedItemsError?.message);
      } else {
        setData(updatedData);
        setItems(updatedItems || []);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        window.alert('Bulk order updated successfully.');
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error updating bulk order: ${error.message}`);
    }

    setLoading(false);
  };

// Helper function to check if itemid is used in other tables (for bulk order)
  const checkItemUsage = async (itemid, currentBulkno) => {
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

      // Check in booking_items table for booknos with this itemid
      const { data: bookingItemsData, error: bookingItemsError } = await supabase
        .from('booking_items')
        .select('bookno')
        .eq('itemid', itemid);
      if (bookingItemsError) throw bookingItemsError;

      let bookingData = [];
      if (bookingItemsData && bookingItemsData.length > 0) {
        const booknos = bookingItemsData.map(bi => bi.bookno);
        // Now check in booking table for these booknos (exclude cancelled status)
        const { data: bookingStatusData, error: bookingStatusError } = await supabase
          .from('booking')
          .select('bookno, status')
          .in('bookno', booknos)
          .neq('status', 'cancelled');
        if (bookingStatusError) throw bookingStatusError;
        bookingData = bookingStatusData;
      }

      // Check in installments table (exclude cancelled status)
      const { data: installmentData, error: installmentError } = await supabase
        .from('installments')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (installmentError) throw installmentError;

      // Check in other bulk orders (excluding current one and cancelled status)
      const { data: otherBulkOrderData, error: otherBulkOrderError } = await supabase
        .from('bulkorder_items')
        .select('itemid, bulkno, bulkorder!inner(status)')
        .eq('itemid', itemid)
        .neq('bulkno', currentBulkno)
        .neq('bulkorder.status', 'cancelled');

      if (otherBulkOrderError) throw otherBulkOrderError;

      // Return true if item is used in any other table/order (excluding cancelled)
      return (
        (purchaseData && purchaseData.length > 0) ||
        (transactionData && transactionData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (installmentData && installmentData.length > 0) ||
        (otherBulkOrderData && otherBulkOrderData.length > 0)
      );
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Updated Cancel Bulk Order function
  const handleCancelBulkOrder = async () => {
    const confirmCancel = window.confirm("Are you sure you want to cancel this bulk order?");
    if (!confirmCancel) return;

    setLoading(true);

    try {
      const { bulkno } = data;

      // Step 1: Update the bulk order status to cancelled
      const { error: cancelError } = await supabase
        .from('bulkorder')
        .update({ status: 'cancelled' })
        .eq('bulkno', bulkno);

      if (cancelError) {
        setError(cancelError.message);
        setLoading(false);
        return;
      }

      // Step 2: Handle item statuses for all items in the bulk order
      for (const item of items) {
        const isItemUsed = await checkItemUsage(item.itemid, bulkno);
        
        if (!isItemUsed) {
          // Item is not used elsewhere, change status to available
          const { error: updateInventoryError } = await supabase
            .from('inventory')
            .update({ status: 'available' })
            .eq('itemid', item.itemid);

          if (updateInventoryError) {
            setError(updateInventoryError.message);
            setLoading(false);
            return;
          }
        }
      }

      // Step 3: Refresh bulk order data
      const { data: updatedData, error: refreshError } = await supabase
        .from('bulkorder')
        .select('*')
        .eq('bulkno', bulkno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        window.alert('Bulk order has been cancelled and available items have been updated.');
        navigate('/bulkorder/bulkorderListing');
        return;
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error cancelling bulk order: ${error.message}`);
    }

    setLoading(false);
    window.location.reload();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => ({ ...prev, [name]: value }));
  };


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

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className='text-gray-600 text-sm p-6'>Loading...</div>;
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading bulk order details</div>;

  const formData = isEditMode ? editData : data;

  return (
    <div className='px-4 py-2'>
      <div className='flex items-center justify-between mb-4'>
        <h1 className='text-2xl font-semibold text-gray-700'>Bulk Order Details</h1>
        <div className='text-5xl font-bold text-red-500'>{formData.bulkno}</div>
      </div>

      <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
        <h1 className='font-semibold'>Bulk Order Information</h1>
        <div className='space-x-2'>
          {isEditMode && (
            <>
              {formData.status?.toLowerCase() === 'open' && (
                <button
                  onClick={handleCancelBulkOrder}
                  disabled={loading}
                  className='bg-red-600 hover:bg-red-800 duration-100 text-white px-4 py-1 rounded text-sm'
                >
                  {loading ? 'Cancelling...' : 'Cancel Bulk Order'}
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
              <label className='block text-gray-600 mb-1'>Bulk Order No</label>
              <input 
                type='text'
                name='bulkno'
                value={formData.bulkno}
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
        <h1 className='font-semibold'>Items Information and Payment Summary</h1>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
        <div className='flex space-x-3'>
          {/* Items Information Section */}
          <div className='bg-white rounded-md shadow-md mb-6 text-sm w-[55%]'>
            <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
              <h1 className='font-semibold'>Items Information ({(isEditMode ? (editData.items?.length || 0) : items.length)} item{(isEditMode ? (editData.items?.length || 0) : items.length) !== 1 ? 's' : ''})</h1>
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
                      <tr className="bg-gray-100 text-[12px] text-center">
                        <th className="border border-gray-300 px-1 py-2 font-semibold text-gray-700">No</th>
                        <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Item ID</th>
                        <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Type</th>
                        <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Name</th>
                        <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Purity</th>
                        <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Weight (g)</th>
                        {isEditMode && <th className="border border-gray-300 px-2 py-2 font-semibold text-gray-700">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {(isEditMode ? editData.items : items).map((item, index) => (
                        <tr key={item.itemid} className="hover:bg-gray-50 text-xs">
                          <td className="border border-gray-300 px-2 py-2 text-center font-medium">
                            {index + 1}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory?.itemid || item.itemid || '-'}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory?.type || item.type || '-'}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory?.name || item.name || '-'}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase text-center">
                            {item.inventory?.purity || item.purity || '-'}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 text-center">
                            {item.inventory?.weight || item.weight || '-'}
                          </td>
                          {isEditMode && (
                            <td className="border border-gray-300 px-2 py-2 text-center">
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
                <div className="text-center text-gray-500 py-8">
                  No items found in this bulk order
                </div>
              )}
            </div>
          </div>
          <PaymentSummary isDisabled={isEditMode} />
        </div>    
      </div>
    </div>
  );
};

export default BulkDetails;