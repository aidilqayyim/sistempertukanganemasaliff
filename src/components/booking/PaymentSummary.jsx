import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { ChevronDown } from 'lucide-react';

const PaymentSummary = ({ isDisabled = false }) => {

  const navigate = useNavigate();
  const [data, setData] = useState('');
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
  const [paymentType, setPaymentType] = useState('');
  const [notes, setNotes] = useState(''); // Add notes state
  
  // Simplified state for managing payment actions
  const [saveEnabled, setSaveEnabled] = useState(true);
  const [transactionStatus, setTransactionStatus] = useState('open');

  const search = new URLSearchParams(useLocation().search);
  const refno = search.get("RefNo");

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
        
        // Set payment type from data
        if (data.paymenttype) {
          setPaymentType(data.paymenttype.toLowerCase());
        }
        
        // Set workmanship price if it exists in data
        if (data.workmanship) {
          setWorkmanshipPrice(data.workmanship);
        }
        
        // Set payment amounts if they exist in data
        if (data.cashamount) setCashAmt(data.cashamount);
        if (data.qramount) setQrAmt(data.qramount);
        if (data.cardamount) setCardAmt(data.cardamount);
        
        // Set notes if it exists in data
        if (data.notes) setNotes(data.notes);
        
        // Set transaction status
        if (data.status) {
          setTransactionStatus(data.status.toLowerCase());
        }

        // Fetch gold price at creation time if timeofprice exists
        if (data.timeofprice) {
          const { data: creationGoldPrice, error: creationGoldPriceError } = await supabase
            .from('goldprice')
            .select('price')
            .eq('priceid', data.timeofprice)
            .single();

          if (creationGoldPriceError) {
            console.error('Error fetching creation gold price:', creationGoldPriceError);
            console.error('Price ID used:', data.timeofprice);
            setGoldPriceAtCreation(parseFloat(currentGoldPrice) || 0); // Fall back to current price
            
            // Calculate total after setting gold price (using fallback)
            const w = parseFloat(data.inventory.weight) || 0;
            const gold = parseFloat(currentGoldPrice) || 0;
            const work = parseFloat(data.workmanship) || 0;
            const mc = parseFloat(data.inventory.makingcharges) || 0;
            
            const calcTotal = (w * gold) + work + mc;
            setTotal(calcTotal.toFixed(2));
          } else {
            console.log('Creation gold price data:', creationGoldPrice);
            const creationPrice = creationGoldPrice.price || 0;
            console.log('Setting gold price at creation to:', parseFloat(creationPrice));
            setGoldPriceAtCreation(parseFloat(creationPrice));
            
            // Calculate total after setting gold price (using historical price)
            const w = parseFloat(data.inventory.weight) || 0;
            const gold = parseFloat(creationPrice) || 0;
            const work = parseFloat(data.workmanship) || 0;
            const mc = parseFloat(data.inventory.makingcharges) || 0;
            
            const calcTotal = (w * gold) + work + mc;
            setTotal(calcTotal.toFixed(2));
          }
        } else {
          // No historical price available, use current
          console.log('No timeofprice field found, using current price');
          setGoldPriceAtCreation(parseFloat(currentGoldPrice) || 0);
          
          // Calculate total using current price
          const w = parseFloat(data.inventory.weight) || 0;
          const gold = parseFloat(currentGoldPrice) || 0;
          const work = parseFloat(data.workmanship) || 0;
          const mc = parseFloat(data.inventory.makingcharges) || 0;
          
          const calcTotal = (w * gold) + work + mc;
          setTotal(calcTotal.toFixed(2));
        }
      }
      setLoading(false);
    };
    getData();
  }, [refno, currentGoldPrice]);

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { data, error } = await supabase
        .from('goldprice')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
      else {
        setCurrentGoldPrice(data.price);
        
        // If we have transaction data, recalculate total when gold price loads
        if (data.price && refno) {
          const recalculateTotal = async () => {
            const { data: txnData } = await supabase
              .from('transaction')
              .select('*, inventory(*)')
              .ilike('refno', refno)
              .limit(1)
              .single();
              
            if (txnData) {
              const w = parseFloat(txnData.inventory.weight) || 0;
              const gold = parseFloat(goldPriceAtCreation) || parseFloat(data.price) || 0;
              const work = parseFloat(txnData.workmanship) || 0;
              const mc = parseFloat(txnData.inventory.makingcharges) || 0;
              
              const calcTotal = w * gold + work + mc;
              setTotal(calcTotal.toFixed(2));
            }
          };
          
          recalculateTotal();
        }
      }
    };

    getGoldPrice();
  }, [refno, goldPriceAtCreation]);

  // Handle notes change
  const handleNotesChange = (e) => {
    if (isInputDisabled) return;
    setNotes(e.target.value);
    setSaveEnabled(true);
  };

  // Auto-recalculate function - called on blur of payment inputs
  const autoRecalculate = () => {
    if (!data || !data.inventory || isInputDisabled) return;
    
    const w = parseFloat(data.inventory.weight) || 0;
    const gold = parseFloat(goldPriceAtCreation) || 0;
    const work = parseFloat(workmanshipPrice) || 0;
    const mc = parseFloat(data.inventory.makingcharges) || 0;

    const calcTotal = w * gold + work + mc;
    setTotal(calcTotal.toFixed(2));
    
    // Mark as modified to enable the save button
    setSaveEnabled(true);
  };

  // Calculate total and update payment amounts based on payment type
  const handleRecalculate = () => {
    if (!data || !data.inventory) return;
    
    const w = parseFloat(data.inventory.weight) || 0;
    const gold = parseFloat(goldPriceAtCreation) || 0;
    const work = parseFloat(workmanshipPrice) || 0;
    const mc = parseFloat(data.inventory.makingcharges) || 0;

    const calcTotal = w * gold + work + mc;
    setTotal(calcTotal.toFixed(2));
    
    // Update payment amount based on selected payment type
    const totalAmount = parseFloat(calcTotal.toFixed(2));
    
    if (paymentType === 'cash') {
      setCashAmt(totalAmount);
      setQrAmt(0);
      setCardAmt(0);
    } else if (paymentType === 'qr transfer') {
      setCashAmt(0);
      setQrAmt(totalAmount);
      setCardAmt(0);
    } else if (paymentType === 'card') {
      setCashAmt(0);
      setQrAmt(0);
      setCardAmt(totalAmount);
    } else {
      // Default case: distribute to other amount if no payment type selected
      setCashAmt(0);
      setQrAmt(0);
      setCardAmt(0);
    }
    
    // Mark as modified to enable the save button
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

  // Handle Save button click - MODIFIED TO INCLUDE NOTES
  const handleSave = async () => {
    setLoading(true);
    
    try {
      const { error } = await supabase
        .from('transaction')
        .update({
          workmanship: parseFloat(workmanshipPrice) || 0,
          cashamount: parseFloat(cashAmt) || 0,
          qramount: parseFloat(qrAmt) || 0,
          cardamount: parseFloat(cardAmt) || 0,
          paymenttype: paymentType || 'cash',
          notes: notes || null,
        })
        .eq('refno', refno);
      
      if (error) {
        setError(error.message);
        window.alert(`Error saving: ${error.message}`);
      } else {
        setSaveEnabled(false);
        window.alert('Payment details saved successfully!');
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

  // Handle Accept Payment button click - WITH CREDIT VALIDATION AND NOTES
  const handleAcceptPayment = async () => {
    // Check if there's a credit amount
    const creditAmount = calculateCreditAmount();
    const creditValue = parseFloat(creditAmount);
    
    // If credit amount is not zero, show confirmation dialog
    if (creditValue !== 0) {
      const creditDisplay = creditValue > 0 ? `+RM${Math.abs(creditValue).toFixed(2)}` : `-RM${Math.abs(creditValue).toFixed(2)}`;
      const message = `There is a credit amount of ${creditDisplay}. Do you still want to accept payment?`;
      
      const confirmAccept = window.confirm(message);
      if (!confirmAccept) {
        return; // User cancelled, don't proceed
      }
    }
    
    setLoading(true);
    
    // Update transaction status to pending in Supabase
    const { error } = await supabase
      .from('transaction')
      .update({
        workmanship: parseFloat(workmanshipPrice) || 0,
        cashamount: parseFloat(cashAmt) || 0,
        qramount: parseFloat(qrAmt) || 0,
        cardamount: parseFloat(cardAmt) || 0,
        paymenttype: paymentType || 'cash',
        notes: notes || null,
        status: 'pending',
      })
      .eq('refno', refno);
    
    if (error) {
      setError(error.message);
      window.alert(`Error accepting payment: ${error.message}`);
      setLoading(false);
    } else {
      // Reload the page
      window.location.reload();
    }
  };

  // Handle Complete button click - MODIFIED TO UPDATE ITEM STATUS AND INCLUDE NOTES
  const handleComplete = async () => {
    setLoading(true);
    
    try {

      // Get current timestamp for paymenttime
        const currentTime = new Date().toTimeString().split(' ')[0];

      // Update transaction status to closed in Supabase
      const { error: transactionError } = await supabase
        .from('transaction')
        .update({
          workmanship: parseFloat(workmanshipPrice) || 0,
          cashamount: parseFloat(cashAmt) || 0,
          qramount: parseFloat(qrAmt) || 0,
          cardamount: parseFloat(cardAmt) || 0,
          paymenttype: paymentType || 'cash',
          notes: notes || null,
          status: 'closed',
          paymenttime: currentTime,  // Add paymenttime
          total: parseFloat(total).toFixed(2) || 0  // Add total from input
        })
        .eq('refno', refno);
      
      if (transactionError) {
        throw transactionError;
      }

      // Update inventory item status to 'sold'
      if (data?.inventory?.itemid) {
        const { error: inventoryError } = await supabase
          .from('inventory')
          .update({ status: 'sold' })
          .eq('itemid', data.inventory.itemid);
        
        if (inventoryError) {
          console.error('Error updating inventory status:', inventoryError);
          // Still show success message but log the inventory error
          window.alert(`Transaction completed successfully, but there was an issue updating item status: ${inventoryError.message}`);
        } else {
          window.alert('Transaction completed successfully. Item status updated to SOLD.');
        }
      } else {
        window.alert('Transaction completed successfully.');
      }
      
      navigate(-1);
      
    } catch (error) {
      setError(error.message);
      window.alert(`Error completing transaction: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

// Enhanced helper function to check item usage and handle status logic
const checkItemUsageAndStatus = async (itemid, currentRefno) => {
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

    // Collect all statuses
    const allStatuses = [
      ...(purchaseData || []).map(item => item.status),
      ...(transactionData || []).map(item => item.status),
      ...(bookingData || []).map(item => item.status),
      ...(installmentData || []).map(item => item.status)
    ];

    // Check different status conditions
    const hasCompletedStatus = allStatuses.some(status => 
      status.toLowerCase() === 'closed' || status.toLowerCase() === 'completed'
    );

    const allStatusesAreCancelled = allStatuses.length > 0 && 
      allStatuses.every(status => status.toLowerCase() === 'cancelled');

    const hasOpenOrPendingStatus = allStatuses.some(status => {
      const lowerStatus = status.toLowerCase();
      return lowerStatus === 'open' || lowerStatus === 'pending' || lowerStatus === 'in repair';
    });

    // Check if item is used in any table
    const isUsed = (
      (purchaseData && purchaseData.length > 0) ||
      (transactionData && transactionData.length > 0) ||
      (bookingData && bookingData.length > 0) ||
      (installmentData && installmentData.length > 0)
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
        installments: installmentData?.length || 0
      },
      allStatuses
    };
  } catch (error) {
    console.error('Error checking item usage:', error);
    throw error;
  }
};

// Enhanced function to update inventory status based on usage
const updateInventoryStatus = async (itemid, targetStatus, currentRefno) => {
  try {
    const usageInfo = await checkItemUsageAndStatus(itemid, currentRefno);
    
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

// Updated Handle Open Payment button click with enhanced logic
const handleOpenPayment = async () => {
  setLoading(true);
  
  try {
    // Update transaction status to open in Supabase
    const { error: transactionError } = await supabase
      .from('transaction')
      .update({
        status: 'open'
      })
      .eq('refno', refno);
    
    if (transactionError) {
      throw transactionError;
    }

    // Update inventory status based on usage with enhanced logic
    if (data?.inventory?.itemid) {
      const result = await updateInventoryStatus(data.inventory.itemid, 'reserved', refno);
      
      let statusMessage = 'Transaction reopened for payment!';
      if (result.statusChanged) {
        statusMessage += ` Item status updated to ${result.finalStatus.toUpperCase()}.`;
        if (result.reason) {
          statusMessage += ` (${result.reason})`;
        }
      } else {
        statusMessage += ' Item status remains unchanged as it is used elsewhere.';
      }
      
      window.alert(statusMessage);
    } else {
      window.alert('Transaction reopened for payment!');
    }
    
    window.location.reload();
    
  } catch (error) {
    setError(error.message);
    window.alert(`Error reopening transaction: ${error.message}`);
  } finally {
    setLoading(false);
  }
};

  // Handle Print Receipt button click - MODIFIED TO OPEN IN NEW WINDOW
  const handlePrintReceipt = () => {
    if (!data || !data.refno) {
      window.alert('Transaction data not loaded yet. Please wait and try again.');
      return;
    }

    // Open the print page in a new window
    const printWindow = window.open(`/transaction/printTransaction?RefNo=${data.refno}`, '_blank','noopener','noreferrer');
    if (printWindow) {
      printWindow.blur();
      window.focus();
    }
    
  };

  if (error) window.alert(`Error: ${error}`);
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading transaction details</div>;
  
  const formData = data;
  const isPaymentDisabled = transactionStatus === 'closed';
  const isInputDisabled = isDisabled || transactionStatus === 'closed' || transactionStatus === 'cancelled' || transactionStatus === 'pending';
  const isRecalculateDisabled = isDisabled || transactionStatus === 'closed' || transactionStatus === 'cancelled' || transactionStatus === 'pending';

  // Button state logic
  const isAcceptPaymentEnabled = !isDisabled && !saveEnabled && transactionStatus === 'open';
  const isOpenPaymentEnabled = !isDisabled && (transactionStatus === 'closed' || transactionStatus === 'pending');
  const isCompleteEnabled = !isDisabled && transactionStatus === 'pending';
  const isSaveDisabled = isDisabled || !saveEnabled || isPaymentDisabled || transactionStatus === 'cancelled' || transactionStatus === 'pending';
  

  return (
    <div className='bg-white rounded-md shadow-md w-full text-[12.5px] h-auto'>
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
                              <label htmlFor="priceAtTime" className='w-48 text-gray-700 mr-2'>Gold Price (at the time of transaction) (RM/g)</label>
                              <input
                                id="priceAtTime"
                                name="priceAtTime"
                                type="text"
                                value={goldPriceAtCreation.toFixed(2)}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                              />
                            </div>
                            {/* Making Charges Input */}
                            <div className='flex items-center mb-3'>
                                <label htmlFor="makingCharges" className='w-48 text-gray-700 mr-2'>Making Charges (RM)</label>
                                <input
                                    id="makingCharges"
                                    name="makingCharges"
                                    type="text"
                                    value={formData.inventory.makingcharges?.toString() ?? ''}
                                    readOnly
                                    className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                                />
                            </div>

                            {/* Workmanship Price Input - NOW WITH AUTO-RECALCULATE */}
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
                                    className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            {/* Weight Input */}
                            <div className='flex items-center mb-3'>
                              <label htmlFor="weight" className='w-48 text-gray-700 mr-2'>Weight (g)</label>
                              <input
                                id="weight"
                                name="weight"
                                type="text"
                                value={(() => {
                                  const weight = parseFloat(formData.inventory.weight);
                                  if (Number.isInteger(weight)) {
                                    return weight.toFixed(2);
                                  } else if (weight.toString().split('.')[1]?.length === 1) {
                                    return weight.toFixed(2);
                                  } else {
                                    return weight;
                                  }
                                })()}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                              />
                            </div>

                            {/* Payment Type Select */}
                            <div className="mb-3 relative flex w-[90%] text-gray-700 justify-between items-center">
                                <label className="mb-1">Payment Type</label>
                                <select
                                    value={paymentType || (formData.paymenttype ? formData.paymenttype.toLowerCase() : '')}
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
                            {/* Cash Amount Input - WITH AUTO-RECALCULATE */}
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
                                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            {/* QR Transfer Amount Input - WITH AUTO-RECALCULATE */}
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
                                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>

                            {/* Card Amount Input - WITH AUTO-RECALCULATE */}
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
                                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                                />
                            </div>
                    
                            <div className='mt-5'></div>
                    
                            {/* Credit Amount Input */}
                            <div className='flex items-center mb-3'>
                                <label htmlFor="creditAmount" className='w-48 text-gray-700 mr-2'>Credit Amt.</label>
                                <input
                                id="creditAmount"
                                name="creditAmount"
                                type="text"
                                value={calculateCreditAmount()}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                                />
                            </div>
                    
                            <div className='mt-8'></div>
                    
                            {/* Total Input */}
                            <div className='flex items-center mb-3'>
                                <label htmlFor="total" className='w-48 text-gray-700 mr-2'>Total (RM)</label>
                                <input
                                id="total"
                                name="total"
                                type="text"
                                value={total}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                                />
                            </div>
                        </div>
                    </div>

                    {/* Notes Section - Full Width Below */}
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