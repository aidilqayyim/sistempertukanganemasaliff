import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import PaymentSummaryInstallment from './PaymentSummaryInstallment';

const InstallmentDetails = () => {
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]); // State to store payment history

  const search = new URLSearchParams(useLocation().search);
  const installmentno = search.get("InstallmentNo");

  const navigate = useNavigate();

  // Fetch installment data
  useEffect(() => {
    if (!installmentno) return;

    const getData = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('installments')
        .select('*, inventory(*)')
        .ilike('installmentno', installmentno)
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
  }, [installmentno]);

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { error } = await supabase
        .from('goldprice_installment')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
    };

    getGoldPrice();
  }, []);

  // Fetch payment history
  useEffect(() => {
    const fetchPaymentHistory = async () => {
      if (!installmentno) return;

      try {
        const { data: paymentData, error } = await supabase
          .from('installments_payment')
          .select('id, paymenttime, cashamount, qramount, cardamount, creditleft')
          .eq('installmentno', installmentno)
          .order('paymenttime', { ascending: true });

        if (error) {
          console.error('Error fetching payment history:', error);
          setError(error.message);
        } else {
          console.log('Payment data fetched:', paymentData); // Debug log
          setPaymentHistory(paymentData || []);
        }
      } catch (err) {
        console.error('Error:', err);
        setError(err.message);
      }
    };

    fetchPaymentHistory();
  }, [installmentno]);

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
      installmentno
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
        const isPreviousItemUsed = await checkItemUsage(previousItemId, installmentno);
        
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
        const isNewItemUsed = await checkItemUsage(newItemId, installmentno);
        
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

      // Step 3: Update the installment record
      const { error: installmentError } = await supabase
        .from('installments')
        .update({
          customername,
          phoneno,
          itemid: inventory.itemid
        })
        .eq('installmentno', installmentno);

      if (installmentError) {
        setError(installmentError.message);
        setLoading(false);
        return;
      }

      // Step 4: Refresh installment data
      const { data: updatedData, error: refreshError } = await supabase
        .from('installments')
        .select('*, inventory(*)')
        .eq('installmentno', installmentno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        // Show appropriate success message
        if (itemHasChanged) {
          window.alert('Installment updated successfully. Item statuses have been updated accordingly.');
        } else {
          window.alert('Installment updated successfully.');
        }
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error updating installment: ${error.message}`);
    }

    setLoading(false);
    window.location.reload();
  };

// Helper function to check if itemid is used in other tables (for installments)
  const checkItemUsage = async (itemid, currentInstallmentno) => {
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

      // Check in installments table (excluding current installment and cancelled status)
      const { data: installmentsData, error: installmentsError } = await supabase
        .from('installments')
        .select('itemid, installmentno, status')
        .eq('itemid', itemid)
        .neq('installmentno', currentInstallmentno)
        .neq('status', 'cancelled');
      
      if (installmentsError) throw installmentsError;
      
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
        (installmentsData && installmentsData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (bulkOrderData && bulkOrderData.length > 0)
      );
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Updated Cancel Installment function with item usage check
  const handleCancelInstallment = async () => {
    const confirmCancel = window.confirm("Are you sure you want to cancel this installment?");
    if (!confirmCancel) return;

    setLoading(true);

    try {
      const { installmentno, inventory } = data;

      // Step 1: Update the installment status to cancelled
      const { error: cancelError } = await supabase
        .from('installments')
        .update({ status: 'cancelled' })
        .eq('installmentno', installmentno);

      if (cancelError) {
        setError(cancelError.message);
        setLoading(false);
        return;
      }

      // Step 2: Check if item is used elsewhere
      const isItemUsed = await checkItemUsage(inventory.itemid, installmentno);
      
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

      // Step 3: Refresh installment data
      const { data: updatedData, error: refreshError } = await supabase
        .from('installments')
        .select('*, inventory(*)')
        .eq('installmentno', installmentno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        const statusMessage = isItemUsed 
          ? 'Installment has been cancelled. Item status remains unchanged as it is used elsewhere.'
          : 'Installment has been cancelled and item is now available.';
        
        window.alert(statusMessage);

        navigate('/transaction/installmentsListing');
        return;
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error cancelling installment: ${error.message}`);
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

  // Handle Print Receipt button click - MODIFIED TO OPEN IN NEW WINDOW
  const handlePrintReceipt = (paymentId) => {
    if (!formData?.installmentno) {
      window.alert('Installment number is missing. Unable to print receipt.');
      return;
    }

    const printWindow = window.open(
      `/transaction/printInstallment?InstallmentNo=${formData.installmentno}&id=${paymentId}`,
      '_blank',
      'noopener,noreferrer'
    );

    if (printWindow) {
      printWindow.focus();
    }
  };


  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className='text-gray-600 text-sm p-6'>Loading...</div>;
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading installment details</div>;

  const formData = isEditMode ? editData : data;

return (
    <div className='px-4 py-2'>
        <div className='flex items-center justify-between mb-4'>
            <h1 className='text-2xl font-semibold text-gray-700'>Installment Details</h1>
            <div className='text-5xl font-bold text-red-500'>{formData.installmentno}</div>
        </div>

    <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
      <h1 className='font-semibold'>Installment Information</h1>
      <div className='space-x-2'>
        {isEditMode && (
          <>
          {formData.status?.toLowerCase() === 'open' && (
            <button
            onClick={handleCancelInstallment}
            disabled={loading}
            className='bg-red-600 hover:bg-red-800 duration-100 text-white px-4 py-1 rounded text-sm'
            >
            {loading ? 'Cancelling...' : 'Cancel Installment'}
            </button>
          )}
          </>
        )}
        <button
          onClick={handleEditToggle}
          disabled={['closed', 'cancelled'].includes(formData.status?.toLowerCase())}
          className={`px-4 py-1 rounded text-sm text-white bg-gray-800 hover:bg-gray-900 duration-100 ${
            ['closed', 'cancelled'].includes(formData.status?.toLowerCase())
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
                        <label className='block text-gray-600 mb-1'>Installment No</label>
                        <input 
                            type='text'
                            name='installmentno'
                            value={formData.installmentno}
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
                <PaymentSummaryInstallment isDisabled={isEditMode} />
            </div>    
        </div>
        <div className='bg-yellow-600 text-white pl-4 py-3 rounded-t-md'>
            <h1 className='font-semibold'>Payment History</h1>
        </div>

        <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
          <table className="w-full border text-sm mb-4 text-center text-gray-600">
            <thead className="bg-gray-100">
              <tr className='bg-yellow-600 text-white text-sm'>
                <th className="border px-2 py-2 font-semibold" rowSpan="2">No</th>
                <th className="border px-2 py-2 font-semibold" rowSpan="2" >Date and Time Pay</th>
                <th className="border px-2 py-2 font-semibold" colSpan="3">Paid By (RM)</th>
                <th className="border px-2 py-2 font-semibold" rowSpan="2">Subtotal</th>
                <th className="border px-2 py-2 font-semibold" rowSpan="2" >Credit Left (RM)</th>
                <th className="border px-2 py-2 font-semibold" rowSpan="2" ></th>
              </tr>
              <tr className='bg-yellow-600 text-white text-sm'>
                <th className="border px-2 py-2 font-semibold" colSpan="1">Cash</th>
                <th className="border px-2 py-2 font-semibold" colSpan="1">QR Transfer</th>
                <th className="border px-2 py-2 font-semibold" colSpan="1">Card</th>
              </tr>
            </thead>
            <tbody className='uppercase'>
              {paymentHistory.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">No payment history available for this installment.</td>
                </tr>
              ) : (
                paymentHistory.slice().reverse().map((payment, index) => (
                  <tr key={payment.id || index}>
                    <td className="p-2 border text-center">{paymentHistory.length - index}</td>
                    <td className="p-2 border text-center">
                      {new Date(payment.paymenttime).toLocaleString('en-MY', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: true 
                      }).replace(',', '')}
                    </td>
                    <td className="p-2 border text-center">{parseFloat(payment.cashamount).toFixed(2)}</td>
                    <td className="p-2 border text-center">{parseFloat(payment.qramount).toFixed(2)}</td>
                    <td className="p-2 border text-center">{parseFloat(payment.cardamount).toFixed(2)}</td>
                    <td className="p-2 border text-center">{(
                        parseFloat(payment.cashamount) +
                        parseFloat(payment.qramount) +
                        parseFloat(payment.cardamount)
                      ).toFixed(2)}
                    </td>
                    <td className="p-2 border text-center">{parseFloat(payment.creditleft).toFixed(2)}</td>
                    <td className="p-2 border text-center">
                      <button
                        className='bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-2 rounded text-sm'
                        onClick={() => {
                          handlePrintReceipt(payment.id);
                        }}
                      >
                        Print Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
  
        </div>
    </div>
);
};

export default InstallmentDetails;