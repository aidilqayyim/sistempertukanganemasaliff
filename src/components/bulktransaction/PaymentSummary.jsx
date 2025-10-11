import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { ChevronDown } from 'lucide-react';

const PaymentSummary = ({ isDisabled = false }) => {

  const navigate = useNavigate();
  const [data, setData] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Payment Summary state
  const [currentGoldPrice, setCurrentGoldPrice] = useState('');
  const [goldPriceAtCreation, setGoldPriceAtCreation] = useState(0);
  const [workmanshipPrice, setWorkmanshipPrice] = useState(0);
  const [total, setTotal] = useState(0);
  const [cashAmt, setCashAmt] = useState(0);
  const [qrAmt, setQrAmt] = useState(0);
  const [cardAmt, setCardAmt] = useState(0);
  const [notes, setNotes] = useState(''); // Add notes state
  const [paymentType, setPaymentType] = useState('');
  
  // Simplified state for managing payment actions
  const [saveEnabled, setSaveEnabled] = useState(true);
  const [transactionStatus, setTransactionStatus] = useState('open');

  const search = new URLSearchParams(useLocation().search);
  const bulkno = search.get("bulkNo");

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

  // Fetch bulk order data
  useEffect(() => {
    if (!bulkno) return;

    const getData = async () => {
      setLoading(true);

      // Get bulk order data
      const { data: bulkOrderData, error: bulkError } = await supabase
        .from('bulkorder')
        .select('*')
        .eq('bulkno', bulkno)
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
        .eq('bulkno', bulkno);

      if (itemsError) {
        setError(itemsError.message);
      } else {
        setData(bulkOrderData);
        setItems(itemsData || []);
        
        // Set workmanship price if it exists in data
        if (bulkOrderData.workmanship) {
          setWorkmanshipPrice(bulkOrderData.workmanship);
        }
        
        // Set payment amounts if they exist in data
        if (bulkOrderData.cashamount) setCashAmt(bulkOrderData.cashamount);
        if (bulkOrderData.qramount) setQrAmt(bulkOrderData.qramount);
        if (bulkOrderData.cardamount) setCardAmt(bulkOrderData.cardamount);
        
        // Set notes if it exists in data
        if (bulkOrderData.notes) setNotes(bulkOrderData.notes);
        
        // Set payment type if it exists in data
        if (bulkOrderData.paymenttype) {
          setPaymentType(bulkOrderData.paymenttype.toLowerCase());
        }
        
        // Set transaction status
        if (bulkOrderData.status) {
          setTransactionStatus(bulkOrderData.status.toLowerCase());
        }

        // Fetch gold price at creation time if timeofprice exists
        if (bulkOrderData.timeofprice) {
          const { data: creationGoldPrice, error: creationGoldPriceError } = await supabase
            .from('goldprice_bulkorder')
            .select('price')
            .eq('priceid', bulkOrderData.timeofprice)
            .single();

          if (creationGoldPriceError) {
            console.error('Error fetching creation gold price:', creationGoldPriceError);
            setGoldPriceAtCreation(parseFloat(currentGoldPrice) || 0);
            
            // Calculate total for all items
            calculateTotalForAllItems(itemsData, parseFloat(currentGoldPrice) || 0, bulkOrderData.workmanship || 0);
          } else {
            const creationPrice = creationGoldPrice.price || 0;
            setGoldPriceAtCreation(parseFloat(creationPrice));
            
            // Calculate total for all items
            calculateTotalForAllItems(itemsData, parseFloat(creationPrice), bulkOrderData.workmanship || 0);
          }
        } else {
          setGoldPriceAtCreation(parseFloat(currentGoldPrice) || 0);
          calculateTotalForAllItems(itemsData, parseFloat(currentGoldPrice) || 0, bulkOrderData.workmanship || 0);
        }
      }
      setLoading(false);
    };
    getData();
  }, [bulkno, currentGoldPrice]);

  // Helper function to calculate total for all items
  const calculateTotalForAllItems = (itemsData, goldPrice, workmanship) => {
    if (!itemsData || itemsData.length === 0) {
      setTotal(0);
      return;
    }

    const totalWeight = itemsData.reduce((sum, item) => {
      return sum + (parseFloat(item.inventory?.weight) || 0);
    }, 0);

    const calcTotal = (totalWeight * goldPrice) + (parseFloat(workmanship) || 0);
    setTotal(calcTotal.toFixed(2));
  };

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { data, error } = await supabase
        .from('goldprice_bulkorder')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
      else {
        setCurrentGoldPrice(data.price);
        
        // If we have transaction data, recalculate total when gold price loads
        if (data.price && bulkno) {
          const recalculateTotal = async () => {
            const { data: txnData } = await supabase
              .from('transaction')
              .select('*, inventory(*)')
              .ilike('bulkno', bulkno)
              .limit(1)
              .single();
              
            if (txnData) {
              const w = parseFloat(txnData.inventory.weight) || 0;
              const gold = parseFloat(goldPriceAtCreation) || parseFloat(data.price) || 0;
              const work = parseFloat(txnData.workmanship) || 0;
              
              const calcTotal = w * gold + work;
              setTotal(calcTotal.toFixed(2));
            }
          };
          
          recalculateTotal();
        }
      }
    };

    getGoldPrice();
  }, [bulkno, goldPriceAtCreation]);

  // Handle notes change
  const handleNotesChange = (e) => {
    if (isInputDisabled) return;
    setNotes(e.target.value);
    setSaveEnabled(true);
  };

  // Auto-recalculate function - called on blur of payment inputs
  const autoRecalculate = () => {
    if (!items || items.length === 0 || isInputDisabled) return;
    
    const totalWeight = items.reduce((sum, item) => {
      return sum + (parseFloat(item.inventory?.weight) || 0);
    }, 0);

    const gold = parseFloat(goldPriceAtCreation) || 0;
    const work = parseFloat(workmanshipPrice) || 0;

    const calcTotal = (totalWeight * gold) + work;
    setTotal(calcTotal.toFixed(2));
    
    setSaveEnabled(true);
  };

  // Calculate total and update payment amounts
  const handleRecalculate = () => {
    if (!items || items.length === 0) return;
    
    const totalWeight = items.reduce((sum, item) => {
      return sum + (parseFloat(item.inventory?.weight) || 0);
    }, 0);

    const gold = parseFloat(goldPriceAtCreation) || 0;
    const work = parseFloat(workmanshipPrice) || 0;

    const calcTotal = (totalWeight * gold) + work;
    setTotal(calcTotal.toFixed(2));
    
    setSaveEnabled(true);
  };

  // Handle payment type change
  const handlePaymentTypeChange = (e) => {
    const selectedType = e.target.value;
    setPaymentType(selectedType);
    
    // Update payment amounts based on the new payment type
    // First calculate current total of all payment methods
    const currentTotal = parseFloat(total) || 0;
    
    if (selectedType === 'cash') {
      setCashAmt(currentTotal);
      setQrAmt(0);
      setCardAmt(0);
    } else if (selectedType === 'qr transfer') {
      setCashAmt(0);
      setQrAmt(currentTotal);
      setCardAmt(0);
    } else if (selectedType === 'card') {
      setCashAmt(0);
      setQrAmt(0);
      setCardAmt(currentTotal);
    }
    
    // Mark as modified
    setSaveEnabled(true);
  };

  const handlePaymentValueChange = (setter) => (e) => {
    if (isInputDisabled) return; // ignore changes if pending or closed
    
    const val = e.target.value;
    // Allow empty input or numbers with up to 2 decimals
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      setter(val);
      
      // Mark inputs as modified to enable save button
      setSaveEnabled(true);
    }
  };

  // Handle workmanship price change with auto-recalculate on blur
  const handleWorkmanshipChange = (e) => {
    if (isInputDisabled) return;
    
    const val = e.target.value;
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      setWorkmanshipPrice(val);
      
      // Mark inputs as modified
      setSaveEnabled(true);
    }
  };

  // Handle blur events for payment inputs (auto-recalculate)
  const handlePaymentBlur = () => {
    autoRecalculate();
  };

  // Handle Save button click - NOW INCLUDES paymenttype and total
  const handleSave = async () => {
    setLoading(true);
    
    try {
      const { error } = await supabase
        .from('bulkorder')
        .update({
          workmanship: parseFloat(workmanshipPrice) || 0,
          cashamount: parseFloat(cashAmt) || 0,
          qramount: parseFloat(qrAmt) || 0,
          cardamount: parseFloat(cardAmt) || 0,
          paymenttype: paymentType || null,
          // total removed
          notes: notes || null,
        })
        .eq('bulkno', bulkno);
      
      if (error) {
        setError(error.message);
        window.alert(`Error saving: ${error.message}`);
      } else {
        setSaveEnabled(false);
      }
    } catch (error) {
      window.alert(`Error saving: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Calculate credit amount
  const calculateCreditAmount = () => {
    const totalPayments = parseFloat(cashAmt || 0) + 
                        parseFloat(qrAmt || 0) + 
                        parseFloat(cardAmt || 0);
    const totalAmount = parseFloat(total || 0);
    const diff = totalPayments - totalAmount;
    return diff !== 0 ? (diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)) : '0.00';
  };

  // Handle Accept Payment button click - NOW INCLUDES paymenttype, total, and paymenttime
  const handleAcceptPayment = async () => {
    const creditAmount = calculateCreditAmount();
    const creditValue = parseFloat(creditAmount);
    if (creditValue !== 0) {
      const creditDisplay = creditValue > 0 ? `+RM${Math.abs(creditValue).toFixed(2)}` : `-RM${Math.abs(creditValue).toFixed(2)}`;
      const message = `There is a credit amount of ${creditDisplay}. Do you still want to accept payment?`;
      const confirmAccept = window.confirm(message);
      if (!confirmAccept) {
        return;
      }
    }
    setLoading(true);
    // Get current date in DD/MM/YYYY format
    try {
      const { error } = await supabase
        .from('bulkorder')
        .update({
          workmanship: parseFloat(workmanshipPrice) || 0,
          cashamount: parseFloat(cashAmt) || 0,
          qramount: parseFloat(qrAmt) || 0,
          cardamount: parseFloat(cardAmt) || 0,
          paymenttype: paymentType || null,
          // total removed
          notes: notes || null,
          status: 'pending',
          paymenttime: getCurrentDateTimeLocal(),
        })
        .eq('bulkno', bulkno);
      if (error) {
        setError(error.message);
        window.alert(`Error accepting payment: ${error.message}`);
        setLoading(false);
      } else {
        window.location.reload();
      }
    } catch (error) {
      setError(error.message);
      window.alert(`Error accepting payment: ${error.message}`);
      setLoading(false);
    }
  };

  // Handle Complete button click - NOW INCLUDES paymenttype
  const handleComplete = async () => {
    setLoading(true);
    
    try {

      // Update bulk order status to closed
      const { error: bulkOrderError } = await supabase
        .from('bulkorder')
        .update({
          workmanship: parseFloat(workmanshipPrice) || 0,
          cashamount: parseFloat(cashAmt) || 0,
          qramount: parseFloat(qrAmt) || 0,
          cardamount: parseFloat(cardAmt) || 0,
          paymenttype: paymentType || null,
          notes: notes || null,
          status: 'closed',
          paymenttime: getCurrentDateTimeLocal(),
          // total removed
        })
        .eq('bulkno', bulkno);
      
      if (bulkOrderError) {
        throw bulkOrderError;
      }

      // Update inventory status for all items to 'sold'
      const updatePromises = items.map(item => 
        supabase
          .from('inventory')
          .update({ status: 'sold' })
          .eq('itemid', item.itemid)
      );

      const results = await Promise.all(updatePromises);
      const failedUpdates = results.filter(result => result.error);

      if (failedUpdates.length > 0) {
        console.error('Some items failed to update:', failedUpdates);
        window.alert(`Bulk order completed successfully, but there were issues updating some item statuses.`);
      } else {
        window.alert('Bulk order completed successfully. All items status updated to SOLD.');
      }
      
      navigate('/bulkorder/bulkorderListing');
      
    } catch (error) {
      setError(error.message);
      window.alert(`Error completing bulk order: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

// Enhanced helper function to check item usage and handle status logic
const checkItemUsageAndStatus = async (itemid, currentBulkno) => {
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

    // Collect all statuses including bulk orders
    const allStatuses = [
      ...(purchaseData || []).map(item => item.status),
      ...(transactionData || []).map(item => item.status),
      ...(bookingData || []).map(item => item.status),
      ...(installmentData || []).map(item => item.status),
      ...(otherBulkOrderData || []).map(item => item.bulkorder.status)
    ];

    // Check different status conditions
    const hasCompletedStatus = allStatuses.some(status => 
      status.toLowerCase() === 'closed' || status.toLowerCase() === 'completed'
    );

    const allStatusesAreCancelled = allStatuses.length > 0 && 
      allStatuses.every(status => status.toLowerCase() === 'cancelled');

    const hasOpenOrPendingStatus = allStatuses.some(status => {
      const lowerStatus = status.toLowerCase();
      return lowerStatus === 'open' || lowerStatus === 'pending' || lowerStatus === 'reopened';
    });

    // Check if item is used in any table
    const isUsed = (
      (purchaseData && purchaseData.length > 0) ||
      (transactionData && transactionData.length > 0) ||
      (bookingData && bookingData.length > 0) ||
      (installmentData && installmentData.length > 0) ||
      (otherBulkOrderData && otherBulkOrderData.length > 0)
    );

    return {
      isUsed,
      hasCompletedStatus,
      allStatusesAreCancelled,
      hasOpenOrPendingStatus,
      statusCounts: {
        purchase: purchaseData?.length || 0,
        transaction: transactionData?.length || 0,
        booking: bookingData?.length || 0,
        installments: installmentData?.length || 0,
        bulkorders: otherBulkOrderData?.length || 0
      },
      allStatuses
    };
  } catch (error) {
    console.error('Error checking item usage:', error);
    throw error;
  }
};

// Enhanced function to update inventory status based on usage
const updateInventoryStatus = async (itemid, targetStatus, currentBulkno) => {
  try {
    const usageInfo = await checkItemUsageAndStatus(itemid, currentBulkno);
    
    let finalStatus = targetStatus;
    let reason = '';
    
    // Logic for determining final status:
    // 1. If all statuses are cancelled only -> available
    // 2. If any status is completed/closed -> sold
    // 3. If any status is open/pending/repair -> reserved
    
    if (usageInfo.allStatusesAreCancelled) {
      finalStatus = 'available';
      reason = 'All related records are cancelled';
    } else if (usageInfo.hasCompletedStatus) {
      finalStatus = 'sold';
      reason = 'Item has completed/closed status in other records';
    } else if (usageInfo.hasOpenOrPendingStatus) {
      finalStatus = 'reserved';
      reason = 'Item has open/pending/repair status in other records';
    } else if (!usageInfo.isUsed) {
      // Item not used elsewhere, use target status
      finalStatus = targetStatus;
      reason = 'Item not used in other records';
    } else {
      // Item is used but status unclear, keep as reserved to be safe
      finalStatus = 'reserved';
      reason = 'Item is used elsewhere, setting as reserved for safety';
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
      reason
    };

  } catch (error) {
    console.error('Error updating inventory status:', error);
    throw error;
  }
};

// Updated Handle Open Payment button click
const handleOpenPayment = async () => {
  setLoading(true);
  
  try {
    const { error: bulkOrderError } = await supabase
      .from('bulkorder')
      .update({
        status: 'open'
      })
      .eq('bulkno', bulkno);
    
    if (bulkOrderError) {
      throw bulkOrderError;
    }

    // Update inventory status for all items based on usage
    const updatePromises = items.map(async (item) => {
      try {
        const result = await updateInventoryStatus(item.itemid, 'reserved', bulkno);
        return { success: true, itemid: item.itemid, result };
      } catch (error) {
        return { success: false, itemid: item.itemid, error };
      }
    });

    const results = await Promise.all(updatePromises);
    const failedUpdates = results.filter(result => !result.success);

    if (failedUpdates.length > 0) {
      console.error('Some items failed to update:', failedUpdates);
      window.alert(`Bulk order reopened for payment! Some item statuses may not have been updated properly.`);
    } else {
      window.alert(`Bulk order reopened for payment! All item statuses have been updated accordingly.`);
    }
    
    window.location.reload();
    
  } catch (error) {
    setError(error.message);
    window.alert(`Error reopening bulk order: ${error.message}`);
  } finally {
    setLoading(false);
  }
};

  // Handle Print Receipt button click
  const handlePrintReceipt = () => {
    if (!data || !data.bulkno) {
      window.alert('Bulk order data not loaded yet. Please wait and try again.');
      return;
    }

    const printWindow = window.open(`/bulkorder/printBulkOrder?bulkNo=${data.bulkno}`, '_blank','noopener','noreferrer');
    if (printWindow) {
      printWindow.blur();
      window.focus();
    }
  };

  if (error) window.alert(`Error: ${error}`);
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading bulk order details</div>;
  
  const isPaymentDisabled = transactionStatus === 'closed';
  const isInputDisabled = isDisabled || transactionStatus === 'closed' || transactionStatus === 'cancelled' || transactionStatus === 'pending';
  const isRecalculateDisabled = isDisabled || transactionStatus === 'closed' || transactionStatus === 'cancelled' || transactionStatus === 'pending';

  // Button state logic
  const isAcceptPaymentEnabled = !isDisabled && !saveEnabled && transactionStatus === 'open';
  const isOpenPaymentEnabled = !isDisabled && (transactionStatus === 'closed' || transactionStatus === 'pending');
  const isCompleteEnabled = !isDisabled && transactionStatus === 'pending';
  const isSaveDisabled = isDisabled || !saveEnabled || isPaymentDisabled || transactionStatus === 'cancelled' || transactionStatus === 'pending';
  
  // Calculate total weight for display
  const totalWeight = items.reduce((sum, item) => {
    return sum + (parseFloat(item.inventory?.weight) || 0);
  }, 0);

  // Format total weight: fix floating point precision and format appropriately
  const formatTotalWeight = (weight) => {
    // Round to avoid floating point precision issues
    const roundedWeight = Math.round(weight * 10000) / 10000; // Round to 4 decimal places
    const weightStr = roundedWeight.toString();
    const decimalIndex = weightStr.indexOf('.');
    
    if (decimalIndex === -1) {
      // No decimal point, format to 2 decimal places
      return roundedWeight.toFixed(2);
    } else {
      const decimalPlaces = weightStr.length - decimalIndex - 1;
      if (decimalPlaces <= 1) {
        // 1 or 0 decimal places, format to 2 decimal places
        return roundedWeight.toFixed(2);
      } else {
        // More than 1 decimal place, keep as-is but rounded
        return weightStr;
      }
    }
  };

  return (
    <div className='bg-white rounded-md shadow-md w-[80%] text-[12.5px] h-auto'>
        {/* Header */}
        <div className='bg-yellow-600 text-white py-2 px-4 flex justify-between items-center rounded-t-md'>
            <h1 className='font-semibold text-sm'>Payment Summary</h1>
            <div className='space-x-2'>
                <button 
                  className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-3 py-1 rounded text-sm ${isRecalculateDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleRecalculate}
                  disabled={isRecalculateDisabled}
                >
                  Calculate
                </button>
                <button 
                  className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-3 py-1 rounded text-sm ${!isOpenPaymentEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleOpenPayment}
                  disabled={!isOpenPaymentEnabled}
                >
                  Open Payment
                </button>
            </div>
        </div>

        <div className='px-6 py-5'>
            {loading ? (
                <div className='text-gray-600 text-sm p-6'>Loading...</div>
                ) : (
                <>
                    <div className='grid grid-cols-2 gap-x-8'>
                        {/* Left Column */}
                        <div>
                            <div className='flex items-center mb-3'>
                              <label htmlFor="priceAtTime" className='w-48 text-gray-700 mr-2'>Gold Price (at the time of order) (RM/g)</label>
                              <input
                                id="priceAtTime"
                                name="priceAtTime"
                                type="text"
                                value={goldPriceAtCreation.toFixed(2)}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-32 text-sm focus:outline-none bg-gray-100 font-semibold'
                              />
                            </div>

                            <div className='flex items-center mb-3'>
                                <label htmlFor="workmanshipPrice" className='w-48 text-gray-700 mr-2'>Workmanship Price (RM)</label>
                                <input
                                    id="workmanshipPrice"
                                    name="workmanshipPrice"
                                    type="text"
                                    value={`${workmanshipPrice}`}
                                    onChange={handleWorkmanshipChange}
                                    onBlur={handlePaymentBlur}
                                    readOnly={isInputDisabled}
                                    className={`border border-gray-300 rounded px-3 py-1.5 w-32 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            <div className='flex items-center mb-3'>
                              <label htmlFor="totalWeight" className='w-48 text-gray-700 mr-2'>Total Weight (g)</label>
                              <input
                                id="totalWeight"
                                name="totalWeight"
                                type="text"
                                value={formatTotalWeight(totalWeight)}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-32 text-sm focus:outline-none bg-gray-100 font-semibold'
                              />
                            </div>

                            <div className='flex items-center mb-3'>
                              <label htmlFor="itemCount" className='w-48 text-gray-700 mr-2'>Number of Items</label>
                              <input
                                id="itemCount"
                                name="itemCount"
                                type="text"
                                value={items.length}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-32 text-sm focus:outline-none bg-gray-100 font-semibold'
                              />
                            </div>

                            {/* Payment Type Select */}
                            <div className="mb-3 relative flex w-[90%] text-gray-700 justify-between items-center">
                                <label className="mb-1">Payment Type</label>
                                <select
                                    value={paymentType}
                                    onChange={handlePaymentTypeChange}
                                    className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none appearance-none ${isInputDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                    disabled={isInputDisabled}
                                >
                                    <option disabled value="">[Please Select]</option>
                                    <option value="cash">Cash</option>
                                    <option value="qr transfer">QR Transfer</option>
                                    <option value="card">Card</option>
                                    <option value="trade in">Trade In</option>
                                    <option value="other">Other</option>
                                </select>
                                <ChevronDown
                                    size={20}
                                    className="pointer-events-none absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
                                />
                            </div>
                        </div>

                        {/* Right Column */}
                        <div>
                            <div className='flex items-center mb-3'>
                                <label htmlFor="cashAmount" className='w-48 text-gray-700 mr-2'>Cash Amt.</label>
                                <input
                                id="cashAmount"
                                name="cashAmount"
                                type="text"
                                value={cashAmt}
                                onChange={handlePaymentValueChange(setCashAmt)}
                                onBlur={handlePaymentBlur}
                                readOnly={isInputDisabled}
                                className={`border border-gray-300 rounded px-3 py-1.5 w-36 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            <div className='flex items-center mb-3'>
                                <label htmlFor="qrAmount" className='w-48 text-gray-700 mr-2'>QR Transfer Amt.</label>
                                <input
                                id="qrAmount"
                                name="qrAmount"
                                type="text"
                                value={qrAmt}
                                onChange={handlePaymentValueChange(setQrAmt)}
                                onBlur={handlePaymentBlur}
                                readOnly={isInputDisabled}
                                className={`border border-gray-300 rounded px-3 py-1.5 w-36 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            <div className='flex items-center mb-3'>
                                <label htmlFor="cardAmount" className='w-48 text-gray-700 mr-2'>Card Amt.</label>
                                <input
                                id="cardAmount"
                                name="cardAmount"
                                type="text"
                                value={cardAmt}
                                onChange={handlePaymentValueChange(setCardAmt)}
                                onBlur={handlePaymentBlur}
                                readOnly={isInputDisabled}
                                className={`border border-gray-300 rounded px-3 py-1.5 w-36 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>
                    
                            <div className='flex items-center mb-3'>
                                <label htmlFor="creditAmount" className='w-48 text-gray-700 mr-2'>Credit Amt.</label>
                                <input
                                id="creditAmount"
                                name="creditAmount"
                                type="text"
                                value={calculateCreditAmount()}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-36 text-sm focus:outline-none bg-gray-100 font-semibold'
                                />
                            </div>
                    
                            <div className='flex items-center mb-3'>
                                <label htmlFor="total" className='w-48 text-gray-700 mr-2'>Total (RM)</label>
                                <input
                                id="total"
                                name="total"
                                type="text"
                                value={total}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-36 text-sm focus:outline-none bg-gray-100 font-semibold'
                                />
                            </div>
                        </div>
                    </div>

                    {/* Notes Section */}
                    <div className='mt-4 border-t pt-4'>
                        <div className='flex items-start'>
                            <label htmlFor="notes" className='w-24 text-gray-700 mr-2 mt-1'>Notes</label>
                            <textarea
                                id="notes"
                                name="notes"
                                value={notes}
                                onChange={handleNotesChange}
                                readOnly={isInputDisabled}
                                rows="3"
                                className={`border border-gray-300 rounded px-3 py-2 flex-1 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-500 resize-none ${isInputDisabled ? 'bg-gray-100' : ''}`}
                            />
                        </div>
                    </div>
                </>
            )}
        </div>

        {/* Bottom Buttons */}
        <div className='bg-gray-100 border-t px-6 py-3 flex justify-between rounded-b-md shadow-md'>
            <div className='space-x-3'>
                <button 
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-2 rounded ${!isAcceptPaymentEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleAcceptPayment}
                    disabled={!isAcceptPaymentEnabled}
                >
                    Accept Payment
                </button>
                <button 
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-2 rounded ${isSaveDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleSave}
                    disabled={isSaveDisabled}
                >
                    Save
                </button>
                <button 
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-2 rounded ${!isOpenPaymentEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handlePrintReceipt}
                    disabled={!isOpenPaymentEnabled}
                >
                    Print Receipt
                </button>
            </div>
            <div>
                <button 
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-5 py-2 rounded ${!isCompleteEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleComplete}
                    disabled={!isCompleteEnabled}
                >
                    Complete
                </button>
            </div>
        </div>
    </div>
  );
};

export default PaymentSummary;