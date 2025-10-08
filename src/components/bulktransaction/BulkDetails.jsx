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
    }
    setIsEditMode(!isEditMode);
  };

  // // Updated Save function for bulk order
  // const handleSave = async () => {
  //   const {
  //     customername,
  //     phoneno,
  //     bulkno
  //   } = editData;

  //   if (!customername || !phoneno) {
  //     window.alert("Please fill in all required fields.");
  //     return;
  //   }

  //   setLoading(true);

  //   try {
  //     // Update the bulk order record
  //     const { error: bulkOrderError } = await supabase
  //       .from('bulkorder')
  //       .update({
  //         customername,
  //         phoneno
  //       })
  //       .eq('bulkno', bulkno);

  //     if (bulkOrderError) {
  //       setError(bulkOrderError.message);
  //       setLoading(false);
  //       return;
  //     }

  //     // Refresh bulk order data
  //     const { data: updatedData, error: refreshError } = await supabase
  //       .from('bulkorder')
  //       .select('*')
  //       .eq('bulkno', bulkno)
  //       .single();

  //     if (refreshError) {
  //       setError(refreshError.message);
  //     } else {
  //       setData(updatedData);
  //       setEditData(JSON.parse(JSON.stringify(updatedData)));
  //       setIsEditMode(false);
  //       window.alert('Bulk order updated successfully.');
  //     }

  //   } catch (error) {
  //     setError(error.message);
  //     window.alert(`Error updating bulk order: ${error.message}`);
  //   }

  //   setLoading(false);
  //   window.location.reload();
  // };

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

      // Check in booking table (exclude cancelled status)
      const { data: bookingData, error: bookingError } = await supabase
        .from('booking')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (bookingError) throw bookingError;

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
          {/* {isEditMode && (
            <button onClick={handleSave} disabled={loading} className='bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm'>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          )} */}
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
              <h1 className='font-semibold'>Items Information ({items.length} items)</h1>
            </div>
            <div className='px-3 py-4'>
              {items.length > 0 ? (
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
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => (
                        <tr key={item.itemid} className="hover:bg-gray-50 text-xs">
                          <td className="border border-gray-300 px-2 py-2 text-center font-medium">
                            {index + 1}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory.itemid}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory.type} SECOND
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase">
                            {item.inventory.name}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 uppercase text-center">
                            {item.inventory.purity}
                          </td>
                          <td className="border border-gray-300 px-2 py-2 text-center">
                            {item.inventory.weight}
                          </td>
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