import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { ChevronDown } from 'lucide-react';

const PaymentSummary = () => {

  const navigate = useNavigate();
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  
  // Payment Summary state
  const [currentGoldPrice, setCurrentGoldPrice] = useState('');
  const [workmanshipPrice, setWorkmanshipPrice] = useState(0);
  const [makingCharges, setMakingCharges] = useState('');
  const [total, setTotal] = useState(0);
  const [cashAmt, setCashAmt] = useState(0);
  const [qrAmt, setQrAmt] = useState(0);
  const [cardAmt, setCardAmt] = useState(0);
  const [paymentType, setPaymentType] = useState('');
  
  // New state for managing payment actions
  const [saveEnabled, setSaveEnabled] = useState(true);
  const [acceptPaymentEnabled, setAcceptPaymentEnabled] = useState(false);
  const [openPaymentEnabled, setOpenPaymentEnabled] = useState(false);
  const [completeEnabled, setCompleteEnabled] = useState(false);
  const [purchaseStatus, setPurchaseStatus] = useState('open');
  const [inputsModified, setInputsModified] = useState(false);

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
        setEditData(JSON.parse(JSON.stringify(data))); // Create a deep copy for editing
        setItemSearch(data.inventory.itemid); // Initialize item search with current itemid
        setMakingCharges(data.inventory.makingcharges);
        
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
        
        // Calculate the total based on existing data
        const w = parseFloat(data.inventory.weight) || 0;
        const gold = parseFloat(currentGoldPrice) || 0;
        const work = parseFloat(data.workmanship) || 0;
        const mc = parseFloat(data.inventory.makingcharges) || 0;
        
        const calcTotal = w * gold + work + mc;
        setTotal(calcTotal.toFixed(2));
        
        // Set purchase status
        if (data.status) {
          setPurchaseStatus(data.status.toLowerCase());
          
          // Configure buttons based on status
          if (data.status.toLowerCase() === 'closed') {
            setSaveEnabled(false);
            setAcceptPaymentEnabled(false);
            setOpenPaymentEnabled(true);
            setCompleteEnabled(false);
          } else {
            setSaveEnabled(true);
            setAcceptPaymentEnabled(false);
            setOpenPaymentEnabled(false);
            setCompleteEnabled(false);
          }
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
        
        // If we have purchase data, recalculate total when gold price loads
        if (data.price && purchaseno) {
          const recalculateTotal = async () => {
            const { data: txnData } = await supabase
              .from('purchase')
              .select('*, inventory(*)')
              .ilike('purchaseno', purchaseno)
              .limit(1)
              .single();
              
            if (txnData) {
              const w = parseFloat(txnData.inventory.weight) || 0;
              const gold = parseFloat(data.price) || 0;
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
  }, [purchaseno]);

  // Calculate total and update payment amounts based on payment type
  const handleRecalculate = () => {
    if (!data || !data.inventory) return;
    
    const w = parseFloat(data.inventory.weight) || 0;
    const gold = parseFloat(currentGoldPrice) || 0;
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
    setInputsModified(true);
    setSaveEnabled(true);
    setAcceptPaymentEnabled(false);
    setCompleteEnabled(false);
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
    setInputsModified(true);
    setSaveEnabled(true);
    setAcceptPaymentEnabled(false);
    setCompleteEnabled(false);
  };

  const handlePaymentValueChange = (setter) => (e) => {
    if (isPaymentDisabled) return; // ignore changes if payment accepted
    
    const val = e.target.value;
    // Allow empty input or numbers with up to 2 decimals
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      setter(val);
      
      // Mark inputs as modified to enable save button
      setInputsModified(true);
      setSaveEnabled(true);
      setAcceptPaymentEnabled(false);
      setCompleteEnabled(false);
    }
  };

  // Handle Save button click
  const handleSave = () => {
    setSaveEnabled(false);
    setAcceptPaymentEnabled(true);
    setInputsModified(false);
    setCompleteEnabled(false);
  };

  // Handle Accept Payment button click
  const handleAcceptPayment = async () => {
    setLoading(true);
    
    // Update local state
    setSaveEnabled(false);
    setAcceptPaymentEnabled(false);
    setOpenPaymentEnabled(false);
    setCompleteEnabled(true);
    
    setLoading(false);
  };

  // Handle Complete button click
  const handleComplete = async () => {

    // Update purchase status to closed in Supabase
    const { error } = await supabase
      .from('purchase')
      .update({
        workmanship: parseFloat(workmanshipPrice) || 0,
        cashamount: parseFloat(cashAmt) || 0,
        qramount: parseFloat(qrAmt) || 0,
        cardamount: parseFloat(cardAmt) || 0,
        paymenttype: paymentType || 'cash',
        status: 'closed',
      })
      .eq('purchaseno', purchaseno);
    
    if (error) {
      setError(error.message);
      window.alert(`Error completing purchase: ${error.message}`);
    } else {
      // Update local state
      setPurchaseStatus('closed');
      setSaveEnabled(false);
      setAcceptPaymentEnabled(false);
      setOpenPaymentEnabled(true);
      setCompleteEnabled(false);
      window.alert('Purchase completed successfully.');
      navigate(-1);
    }
    
  };

  // Handle Open Payment button click
  const handleOpenPayment = async () => {
    
    // Update purchase status to open in Supabase
    const { error } = await supabase
      .from('purchase')
      .update({
        status: 'open'
      })
      .eq('purchaseno', purchaseno);
    
    if (error) {
      setError(error.message);
      window.alert(`Error reopening purchase: ${error.message}`);
    } else {
      // Update local state
      setPurchaseStatus('open');
      setSaveEnabled(true);
      setAcceptPaymentEnabled(false);
      setOpenPaymentEnabled(false);
      setCompleteEnabled(false);
      window.alert('Purchase reopened for payment!');
      window.location.reload();
    }
    
  };

  // Handle Print Receipt button click - UPDATED TO NAVIGATE TO PURCHASE RECEIPT
  const handlePrintReceipt = () => {
    navigate(`/purchase/printPurchase?purchaseNo=${purchaseno}`);
  };

  if (error) window.alert(`Error: ${error}`);
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading purchase details</div>;
  
  const formData = isEditMode ? editData : data;
  const isPaymentDisabled = purchaseStatus === 'closed';

  // Calculate credit amount
  const calculateCreditAmount = () => {
    const totalPayments = parseFloat(cashAmt || 0) + 
                        parseFloat(qrAmt || 0) + 
                        parseFloat(cardAmt || 0);
    const totalAmount = parseFloat(total || 0);
    const diff = totalPayments - totalAmount;
    return diff !== 0 ? (diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)) : '0.00';
  };

  return (
    <div className='bg-white rounded-md shadow-md w-full text-[12.5px] h-96'>
        {/* Header */}
        <div className='bg-yellow-600 text-white py-2 px-4 flex justify-between items-center rounded-t-md'>
            <h1 className='font-semibold text-sm'>Payment Summary</h1>
            <div className='space-x-2'>
                <button 
                  className={`bg-gray-800 text-white px-3 py-1 rounded text-sm ${isPaymentDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleRecalculate}
                  disabled={isPaymentDisabled}
                >
                  Calculate
                </button>
                <button 
                  className={`bg-gray-800 text-white px-3 py-1 rounded text-sm ${!openPaymentEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleOpenPayment}
                  disabled={!openPaymentEnabled}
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
                        {/* Current Gold Price Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="currentGoldPrice" className='w-48 text-gray-700 mr-2'>Current Gold Price (RM/g)</label>
                            <input
                                id="currentGoldPrice"
                                name="currentGoldPrice"
                                type="text"
                                value={currentGoldPrice?.toString() ?? ''}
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

                        {/* Workmanship Price Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="workmanshipPrice" className='w-48 text-gray-700 mr-2'>Workmanship Price (RM)</label>
                            <input
                                id="workmanshipPrice"
                                name="workmanshipPrice"
                                type="text"
                                value={`${workmanshipPrice}`}
                                onChange={handlePaymentValueChange(setWorkmanshipPrice)}
                                readOnly={isPaymentDisabled}
                                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isPaymentDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                            />
                        </div>

                        {/* Weight Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="weight" className='w-48 text-gray-700 mr-2'>Weight (g)</label>
                            <input
                                id="weight"
                                name="weight"
                                type="text"
                                value={parseFloat(formData.inventory.weight).toFixed(2)}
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
                                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none appearance-none ${isPaymentDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                disabled={isPaymentDisabled}
                            >
                                <option disabled value="">[Please Select]</option>
                                <option value="cash">Cash</option>
                                <option value="qr transfer">QR Transfer</option>
                                <option value="card">Card</option>
                            </select>
                            <ChevronDown
                                size={20}
                                className="pointer-events-none absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
                            />
                        </div>
                    </div>

                    {/* Right Column */}
                    <div>
                        {/* Cash Amount Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="cashAmount" className='w-48 text-gray-700 mr-2'>Cash Amt.</label>
                            <input
                            id="cashAmount"
                            name="cashAmount"
                            type="text"
                            value={cashAmt}
                            onChange={handlePaymentValueChange(setCashAmt)}
                            readOnly={isPaymentDisabled}
                            className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isPaymentDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                            />
                        </div>

                        {/* QR Transfer Amount Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="qrAmount" className='w-48 text-gray-700 mr-2'>QR Transfer Amt.</label>
                            <input
                            id="qrAmount"
                            name="qrAmount"
                            type="text"
                            value={qrAmt}
                            onChange={handlePaymentValueChange(setQrAmt)}
                            readOnly={isPaymentDisabled}
                            className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isPaymentDisabled ? 'bg-gray-100 font-semibold' : ''}`}
                            />
                        </div>

                        {/* Card Amount Input */}
                        <div className='flex items-center mb-3'>
                            <label htmlFor="cardAmount" className='w-48 text-gray-700 mr-2'>Card Amt.</label>
                            <input
                            id="cardAmount"
                            name="cardAmount"
                            type="text"
                            value={cardAmt}
                            onChange={handlePaymentValueChange(setCardAmt)}
                            readOnly={isPaymentDisabled}
                            className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${isPaymentDisabled ? 'bg-gray-100 font-semibold' : ''}`}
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
                </>
            )}
        </div>

        {/* Bottom Buttons */}
        <div className='bg-gray-100 border-t px-6 py-3 flex justify-between rounded-b-md shadow-md'>
            <div className='space-x-3'>
                <button 
                    className={`bg-gray-800 text-white px-4 py-2 rounded ${!acceptPaymentEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleAcceptPayment}
                    disabled={!acceptPaymentEnabled}
                >
                    Accept Payment
                </button>
                <button 
                    className={`bg-gray-800 text-white px-4 py-2 rounded ${!saveEnabled || isPaymentDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleSave}
                    disabled={!saveEnabled || isPaymentDisabled}
                >
                    Save
                </button>
                <button 
                    className='bg-gray-800 text-white px-4 py-2 rounded'
                    onClick={handlePrintReceipt}
                >
                    Print Receipt
                </button>
            </div>
            <div>
                <button 
                    className={`bg-gray-800 text-white px-5 py-2 rounded ${!completeEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={handleComplete}
                    disabled={!completeEnabled}
                >
                    Complete
                </button>
            </div>
        </div>
    </div>
  );
};

export default PaymentSummary;