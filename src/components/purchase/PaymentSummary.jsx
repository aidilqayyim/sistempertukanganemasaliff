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
  const [total, setTotal] = useState(0);
  const [cashAmt, setCashAmt] = useState(0);
  const [qrAmt, setQrAmt] = useState(0);
  const [paymentType, setPaymentType] = useState('');
  const [notes, setNotes] = useState(''); // Add notes state
  
  // Simplified state for managing payment actions
  const [saveEnabled, setSaveEnabled] = useState(true);
  const [transactionStatus, setTransactionStatus] = useState('open');

  const search = new URLSearchParams(useLocation().search);
  const purchaseno = search.get("purchaseNo");

  // Fetch purchase data
  useEffect(() => {
    if (!purchaseno) return;

    const getData = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .ilike('purchaseno', purchaseno)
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
        
        // Set payment amounts if they exist in data
        if (data.cashamount) setCashAmt(data.cashamount);
        if (data.qramount) setQrAmt(data.qramount);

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
            
            console.log('Using current price for calculation as fallback:', gold);
            const calcTotal = (w * gold);
            setTotal(parseFloat(calcTotal.toFixed(2)));
          } else {
            console.log('Creation gold price data:', creationGoldPrice);
            const creationPrice = creationGoldPrice.price || 0;
            console.log('Setting gold price at creation to:', parseFloat(creationPrice));
            setGoldPriceAtCreation(parseFloat(creationPrice));
            
            // Calculate total after setting gold price (using historical price)
            const w = parseFloat(data.inventory.weight) || 0;
            const gold = parseFloat(creationPrice) || 0;
            
            console.log('Using historical price for calculation:', gold);
            const calcTotal = (w * gold);
            setTotal(parseFloat(calcTotal.toFixed(2)));
          }
        } else {
          // No historical price available, use current
          console.log('No timeofprice field found, using current price');
          setGoldPriceAtCreation(parseFloat(currentGoldPrice) || 0);
          
          // Calculate total using current price
          const w = parseFloat(data.inventory.weight) || 0;
          const gold = parseFloat(currentGoldPrice) || 0;
          
          const calcTotal = (w * gold);
          setTotal(parseFloat(calcTotal.toFixed(2)));
        }
      }
      setLoading(false);
    };
    getData();
  }, [purchaseno, currentGoldPrice]);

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
        
        // Only recalculate if we don't have goldPriceAtCreation set yet
        if (goldPriceAtCreation === 0 && data.price && purchaseno) {
          const recalculateTotal = async () => {
            const { data: txnData } = await supabase
              .from('purchase')
              .select('*, inventory(*)')
              .ilike('purchaseno', purchaseno)
              .limit(1)
              .single();
              
            if (txnData) {
              const w = parseFloat(txnData.inventory.weight) || 0;
              const gold = parseFloat(goldPriceAtCreation) || parseFloat(data.price) || 0;
              
              const calcTotal = w * gold;
              setTotal(calcTotal.toFixed(2));
            }
          };
          
          recalculateTotal();
        }
      }
    };

    getGoldPrice();
  }, [purchaseno, goldPriceAtCreation]);

  // Handle notes change
  const handleNotesChange = (e) => {
    if (isInputDisabled) return;
    setNotes(e.target.value);
    setSaveEnabled(true);
  };

  // Auto-recalculate function - called on blur of payment inputs
  const autoRecalculate = () => {
    if (!data || !data.inventory || isInputDisabled) return;
    
    console.log('Auto-recalculating with goldPriceAtCreation:', goldPriceAtCreation);
    const w = parseFloat(data.inventory.weight) || 0;
    const gold = parseFloat(goldPriceAtCreation) || 0;

    // Calculate total based on weight and gold price
    const calcTotal = w * gold;
    console.log(`Calculation: ${w} × ${gold} = ${calcTotal}`);
    setTotal(parseFloat(calcTotal.toFixed(2)));
    
    // Mark as modified to enable the save button
    setSaveEnabled(true);
  };

  // Calculate total and update payment amounts based on payment type
  const handleRecalculate = () => {
    if (!data || !data.inventory) return;
    
    console.log('Recalculating with goldPriceAtCreation:', goldPriceAtCreation);
    const w = parseFloat(data.inventory.weight) || 0;
    const gold = parseFloat(goldPriceAtCreation) || 0;

    // Calculate total based on weight and gold price
    const calcTotal = w * gold;
    console.log(`Calculation: ${w} × ${gold} = ${calcTotal}`);
    setTotal(parseFloat(calcTotal.toFixed(2)));
    
    // Update payment amount based on selected payment type
    const totalAmount = parseFloat(calcTotal.toFixed(2));
    
    if (paymentType === 'cash') {
      setCashAmt(totalAmount);
      setQrAmt(0);
    } else if (paymentType === 'qr transfer') {
      setCashAmt(0);
      setQrAmt(totalAmount);
    } else {
      // Default case: distribute to other amount if no payment type selected
      setCashAmt(0);
      setQrAmt(0);
    }
    
    // Mark as modified to enable the save button
    setSaveEnabled(true);
  };

  // Handle payment type change
  const handlePaymentTypeChange = (e) => {
    const selectedType = e.target.value;
    setPaymentType(selectedType);
    
    // Update payment amounts based on the new payment type
    const currentTotal = parseFloat(total) || 0;
    
    if (selectedType === 'cash') {
      setCashAmt(currentTotal);
      setQrAmt(0);
    } else if (selectedType === 'qr transfer') {
      setCashAmt(0);
      setQrAmt(currentTotal);
    }
    
    // Mark as modified
    setSaveEnabled(true);
  };

  const handlePaymentValueChange = (setter) => (e) => {
    if (isInputDisabled) return; // ignore changes if pending or closed
    
    const val = e.target.value;
    // Allow empty input or numbers with up to 2 decimals
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      // Don't convert to parseFloat yet to allow typing decimal points
      setter(val);
      
      // Mark inputs as modified to enable save button
      setSaveEnabled(true);
    }
  };

  // Handle blur events for payment inputs (auto-recalculate)
  const handlePaymentBlur = () => {
    autoRecalculate();
  };

  // Handle Save button click - ENHANCED WITH NOTES SAVING
  const handleSave = async () => {
    setLoading(true);
    
    try {
      // Update purchase with all current data including notes
      const { error } = await supabase
        .from('purchase')
        .update({
          cashamount: parseFloat(cashAmt || 0),
          qramount: parseFloat(qrAmt || 0),
          paymenttype: paymentType || 'cash',
          notes: notes || '', // Save notes
          total: parseFloat(total) || 0, // Save total payout amount
        })
        .eq('purchaseno', purchaseno);
      
      if (error) {
        setError(error.message);
        window.alert(`Error saving: ${error.message}`);
      } else {
        setSaveEnabled(false);
      }
    } catch (error) {
      setError(error.message);
      window.alert(`Error saving: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Calculate credit amount
  const calculateCreditAmount = () => {
    const totalPayments = (parseFloat(cashAmt) || 0) + 
                        (parseFloat(qrAmt) || 0);
    const totalAmount = parseFloat(total) || 0;
    const diff = totalPayments - totalAmount;
    // Return the raw number for database operations (2 decimals)
    return parseFloat(diff.toFixed(2));
  };

  // Format credit amount for display
  const formatCreditAmount = () => {
    const creditValue = calculateCreditAmount();
    return creditValue !== 0 ? (creditValue > 0 ? `+${creditValue.toFixed(2)}` : creditValue.toFixed(2)) : '0.00';
  };

  // Calculate paid amount (cash + qr) and format for display
  const calculatePaidAmount = () => {
    const paid = (parseFloat(cashAmt) || 0) + (parseFloat(qrAmt) || 0);
    return parseFloat(paid.toFixed(2));
  };

  const formatPaidAmount = () => {
    return calculatePaidAmount().toFixed(2);
  };


  // Handle Accept Payment button click - WITH CREDIT VALIDATION AND NOTES SAVING
  const handleAcceptPayment = async () => {
    // Check if there's a credit amount
    const creditValue = calculateCreditAmount();
    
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
    
    // Update purchase status to pending in Supabase including notes
    const { error } = await supabase
      .from('purchase')
      .update({
        cashamount: parseFloat(cashAmt || 0),
        qramount: parseFloat(qrAmt || 0),
        paymenttype: paymentType || 'cash',
        status: 'pending',
        notes: notes || '', // Save notes
        total: parseFloat(total) || 0, // Save total payout amount
      })
      .eq('purchaseno', purchaseno);
    
    if (error) {
      setError(error.message);
      window.alert(`Error accepting payment: ${error.message}`);
      setLoading(false);
    } else {
      // Reload the page
      window.location.reload();
    }
  };

  // Handle Complete button click - WITHOUT ITEM STATUS CHECKS
  const handleComplete = async () => {
    setLoading(true);
    
    try {
      // Get current time for paymenttime
      const currentTime = new Date().toLocaleString('en-MY', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).replace(',', '');

      // Update purchase status to closed in Supabase including notes
      const { error: purchaseError } = await supabase
        .from('purchase')
        .update({
          cashamount: parseFloat(cashAmt || 0),
          qramount: parseFloat(qrAmt || 0),
          paymenttype: paymentType || 'cash',
          status: 'closed',
          paymenttime: currentTime, 
          notes: notes || '', // Save notes
          total: parseFloat(total) || 0, // Save total payout amount
        })
        .eq('purchaseno', purchaseno);
      
      if (purchaseError) {
        throw purchaseError;
      }

      window.alert('Purchase completed successfully.');
      navigate('/purchase/purchaseListing');
      
    } catch (error) {
      setError(error.message);
      window.alert(`Error completing purchase: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Updated Handle Open Payment button click - simplified without item status checks
  const handleOpenPayment = async () => {
    setLoading(true);
    
    try {
      // Update purchase status to open in Supabase
      const { error: purchaseError } = await supabase
        .from('purchase')
        .update({
          status: 'open'
        })
        .eq('purchaseno', purchaseno);
      
      if (purchaseError) {
        throw purchaseError;
      }

      window.alert('Purchase reopened for payment!');
      window.location.reload();
      
    } catch (error) {
      setError(error.message);
      window.alert(`Error reopening purchase: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Handle Print Receipt button click - MODIFIED TO OPEN IN NEW WINDOW
  const handlePrintReceipt = () => {
    if (!data || !data.purchaseno) {
        window.alert('Purchase data not loaded yet. Please wait and try again.');
      return;
    }

    // Open the print page in a new window without blocking the main window
    const printWindow = window.open(`/purchase/printPurchase?purchaseNo=${data.purchaseno}`, '_blank','noopener','noreferrer');
    if (printWindow) {
      printWindow.blur();
      window.focus();
    }
  };

  console.log('PaymentSummary isDisabled:', isDisabled);
  
  if (error) window.alert(`Error: ${error}`);
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading purchase details</div>;
  
  const formData = data;
  const isPaymentDisabled = isDisabled || transactionStatus === 'closed';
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

        <div className='px-6 py-5 grid grid-cols-2 gap-x-8'>
            {loading ? (
                <div className='text-gray-600 text-sm p-6'>Loading...</div>
                ) : (
                <>
                    {/* Left Column */}
                    <div>
                        {/* Gold Price at Creation Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="goldPriceAtCreation" className='w-48 text-gray-700 mr-2'>Gold Price (at the time of purchase) (RM/g)</label>
                            <input
                                id="goldPriceAtCreation"
                                name="goldPriceAtCreation"
                                type="text"
                                value={goldPriceAtCreation.toFixed(2)}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                            />
                        </div>

                        {/* Weight Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="weight" className='w-48 text-gray-700 mr-2'>Weight (g)</label>
                            <input
                                id="weight"
                                name="weight"
                                type="text"
                                value={formData.inventory.weight}
                                readOnly
                                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                            />
                        </div>

                        {/* Payment Type Select */}
                        <div className="mb-3 relative flex w-full text-gray-700 justify-between items-center">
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
                            className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isInputDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                            />
                        </div>

                        <div className='flex items-center mb-5'>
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

                        {/* Paid Amount (cash + QR) */}
                        <div className='flex items-center mb-2'>
                            <label htmlFor="paidAmount" className='w-48 text-gray-700 mr-2'>Paid Amt.</label>
                            <input
                            id="paidAmount"
                            name="paidAmount"
                            type="text"
                            value={formatPaidAmount()}
                            readOnly
                            className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                            />
                        </div>


                        {/* Total Amount */}
                        <div className='flex items-center mb-5'>
                            <label htmlFor="totalAmount" className='w-48 text-gray-700 mr-2'>Total Payout Amt.</label>
                            <input
                            id="totalAmount"
                            name="totalAmount"
                            type="text"
                            value={parseFloat(total).toFixed(2)}
                            readOnly
                            className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                            />
                        </div>

                
                        {/* Credit Amount Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="creditAmount" className='w-48 text-gray-700 mr-2'>Remaining to Pay Amt.</label>
                            <input
                            id="creditAmount"
                            name="creditAmount"
                            type="text"
                            value={formatCreditAmount()}
                            readOnly
                            className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
                            />
                        </div>


                    </div>
                </>
            )}
        </div>

        {/* Notes Section - NEW ADDITION */}
        <div className='px-6 pb-5 border-t border-gray-200 pt-4'>
            <div className='mb-3'>
                <label htmlFor="notes" className='block text-gray-700 mb-2 font-medium'>Notes</label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    value={notes}
                    onChange={handleNotesChange}
                    disabled={isInputDisabled}
                    className={`w-full border border-gray-300 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent ${isInputDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                />
            </div>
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