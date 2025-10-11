import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';

const PaymentSummaryInstallment = ({ isDisabled = false }) => {
  const [goldPrice, setGoldPrice] = useState(0);
  const [workmanship, setWorkmanship] = useState(0);
  const [weight, setWeight] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [installmentStatus, setInstallmentStatus] = useState('open');
  const [oldCredit, setOldCredit] = useState(0);
  const [cashAmount, setCashAmount] = useState(0);
  const [qrAmount, setQrAmount] = useState(0);
  const [cardAmount, setCardAmount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);
  const [currentCredit, setCurrentCredit] = useState(0);
  const [goldPriceAtCreation, setGoldPriceAtCreation] = useState(0);

  const navigate = useNavigate();

  const search = new URLSearchParams(useLocation().search);
  const installmentno = search.get("InstallmentNo");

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

  // Fetch installment data and gold price
  console.log('PaymentSummaryInstallment isDisabled:', isDisabled);

  useEffect(() => {
    const fetchData = async () => {
      if (!installmentno) return;

      try {
        // Fetch installment data
        const { data: installment, error: installmentError } = await supabase
          .from('installments')
          .select('*, inventory(*)')
          .eq('installmentno', installmentno)
          .single();

        if (installmentError) throw installmentError;

        // Fetch current gold price
        const { data: goldPriceData, error: goldPriceError } = await supabase
          .from('goldprice_installment')
          .select('price')
          .order('dateupdated', { ascending: false })
          .limit(1)
          .single();

        if (goldPriceError) {
          console.error('Gold price error:', goldPriceError);
          // Try alternative approach - get all records and pick the first one
          const { data: allGoldPrices, error: altError } = await supabase
            .from('goldprice_installment')
            .select('price')
            .order('dateupdated', { ascending: false })
            .limit(1);
          
          if (altError || !allGoldPrices || allGoldPrices.length === 0) {
            console.error('Alternative gold price fetch failed:', altError);
            setGoldPrice(0);
          } else {
            console.log('Alternative gold price data:', allGoldPrices[0]);
            const price = allGoldPrices[0].price || 0;
            setGoldPrice(parseFloat(price));
          }
        } else {
          console.log('Gold price data:', goldPriceData);
          const price = goldPriceData.price || 0;
          setGoldPrice(parseFloat(price));
        }

        console.log('Installment data:', installment);
        console.log('Installment timeofprice:', installment.timeofprice);
        // Ensure workmanship defaults to 0 if missing
        setWorkmanship(installment.workmanship ?? 0);
        setWeight(parseFloat(installment.inventory?.weight || 0));
        setInstallmentStatus(installment.status || 'open');

        // Fetch gold price at creation time if timeofprice exists
        if (installment.timeofprice) {
          const { data: creationGoldPrice, error: creationGoldPriceError } = await supabase
            .from('goldprice_installment')
            .select('price')
            .eq('priceid', installment.timeofprice)
            .single();

          if (creationGoldPriceError) {
            console.error('Error fetching creation gold price:', creationGoldPriceError);
            console.error('Price ID used:', installment.timeofprice);
            setGoldPriceAtCreation(goldPrice); // Fall back to current price
          } else {
            console.log('Creation gold price data:', creationGoldPrice);
            const creationPrice = creationGoldPrice.price || 0;
            console.log('Setting gold price at creation to:', parseFloat(creationPrice));
            setGoldPriceAtCreation(parseFloat(creationPrice));
          }
        } else {
          // No historical price available, use current
          console.log('No timeofprice field found, using current price');
          setGoldPriceAtCreation(goldPrice);
        }

      } catch (error) {
        console.error('Error fetching data:', error);
        window.alert(`Error fetching data: ${error.message}`);
      }
    };

    fetchData();
  }, [installmentno, goldPrice]);

  // Calculate total whenever values change
  useEffect(() => {
    const goldValue = goldPriceAtCreation * weight;
    const workmanshipValue = parseFloat(workmanship || 0);
    const calculatedTotal = goldValue + workmanshipValue;
    setTotal(calculatedTotal);
  }, [goldPriceAtCreation, weight, workmanship]);

  // Fetch old credit left
  useEffect(() => {
    const fetchOldCredit = async () => {
      if (!installmentno) return;

      try {
        const { data, error } = await supabase
          .from('installments_payment')
          .select('creditleft, paymenttime')
          .eq('installmentno', installmentno)
          .order('paymenttime', { ascending: false });

        if (error || !data || data.length === 0) {
          console.log('No previous payments found. Setting total as old credit with a negative sign.');
          setOldCredit(-total);
        } else {
          // Take the first row (previous payment)
          setOldCredit(data[0].creditleft || 0);
        }
      } catch (error) {
        console.error('Error fetching old credit:', error);
        setOldCredit(-total);
      }
    };

    fetchOldCredit();
  }, [installmentno, total]);

  const handleEdit = () => {
    const confirmEdit = window.confirm("Are you sure you want to edit this installment? This will change the status to OPEN.");
    if (!confirmEdit) return;

    updateInstallmentStatus('open').then(() => {
      window.location.reload();
    });
  };

  const updateInstallmentStatus = async (newStatus) => {
    try {
      const { error } = await supabase
        .from('installments')
        .update({ status: newStatus })
        .eq('installmentno', installmentno);

      if (error) throw error;
      
      setInstallmentStatus(newStatus);
    } catch (error) {
      console.error('Error updating status:', error);
      window.alert(`Error updating status: ${error.message}`);
    }
  };

  const handleSave = async () => {


    const confirmSave = window.confirm("Are you sure you want to save these changes? This will change the status to PENDING.");
    if (!confirmSave) return;

    setLoading(true);

    try {
      // Ensure workmanship is a valid number before saving
      const workmanshipVal = parseFloat(workmanship);
      const workmanshipToSave = isNaN(workmanshipVal) ? 0 : workmanshipVal;

      const { error } = await supabase
        .from('installments')
        .update({
          workmanship: workmanshipToSave.toFixed(2),
          status: 'pending'
        })
        .eq('installmentno', installmentno);

      if (error) throw error;

      setInstallmentStatus('pending');
      window.alert('Payment summary updated successfully! Status changed to PENDING.');
      window.location.reload();
      
    } catch (error) {
      console.error('Error saving data:', error);
      window.alert(`Error saving data: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleWorkmanshipChange = (e) => {
    const value = e.target.value;
    // Allow only numbers and decimal point
    if (/^\d*\.?\d*$/.test(value)) {
      setWorkmanship(value);
    }
  };

  // Calculate subtotal and current credit whenever cash, QR, or card amounts change
  useEffect(() => {
    const calculateSubtotalAndCredit = () => {
      const calculatedSubtotal = parseFloat(cashAmount || 0) + parseFloat(qrAmount || 0) + parseFloat(cardAmount || 0);
      setSubtotal(calculatedSubtotal.toFixed(2));

      const calculatedCredit = parseFloat(oldCredit || 0) + calculatedSubtotal;
      setCurrentCredit(calculatedCredit > 0 ? `+${calculatedCredit.toFixed(2)}` : calculatedCredit.toFixed(2));
    };

    calculateSubtotalAndCredit();
  }, [cashAmount, qrAmount, cardAmount, oldCredit]);

  const handleUpdatePayment = async () => {
      if (!installmentno) {
        window.alert('Installment number is missing.');
        return;
      }
      const confirmUpdate = window.confirm(`Are you sure you want to update the payment? Subtotal: RM${subtotal}`);
      if (!confirmUpdate) return;

      const paymentData = {
        installmentno,
        cashamount: parseFloat(cashAmount) || 0,
        qramount: parseFloat(qrAmount) || 0,
        cardamount: parseFloat(cardAmount) || 0,
        paymenttime: getCurrentDateTimeLocal(),
        creditleft: parseFloat(currentCredit) || 0,
      };
      
      try {
        const { error } = await supabase
          .from('installments_payment')
          .insert(paymentData);
        if (error) {
          console.error('Error updating payment:', error);
          window.alert(`Error updating payment: ${error.message}`);
        } else {
          window.alert('Payment updated successfully!');
          window.location.reload();
        }
      } catch (error) {
        console.error('Error:', error);
        window.alert(`Error: ${error.message}`);
      }
    };

  const handleCalculate = () => {
    const goldValue = goldPriceAtCreation * weight;
    const workmanshipValue = parseFloat(workmanship || 0);
    const calculatedTotal = goldValue + workmanshipValue;
    setTotal(calculatedTotal);

    const calculatedSubtotal = parseFloat(cashAmount || 0) + parseFloat(qrAmount || 0) + parseFloat(cardAmount || 0);
    setSubtotal(calculatedSubtotal.toFixed(2));
    setCurrentCredit((parseFloat(oldCredit || 0) + calculatedSubtotal).toFixed(2));
  };

  // Enhanced helper function to check item usage and handle status logic
  const checkItemUsageAndStatus = async (itemid, currentInstallmentNo) => {
    try {
      // Check in transaction table (exclude cancelled status)
      const { data: transactionData, error: transactionError } = await supabase
        .from('transaction')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');
      
      if (transactionError) throw transactionError;
      
      // Check in purchase table (exclude cancelled status)
      const { data: purchaseData, error: purchaseError } = await supabase
        .from('purchase')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');
      
      if (purchaseError) throw purchaseError;
      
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
      
      // Check in installments table (excluding current installment and cancelled status)
      const { data: installmentData, error: installmentError } = await supabase
        .from('installments')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('installmentno', currentInstallmentNo)
        .neq('status', 'cancelled');
      
      if (installmentError) throw installmentError;

      // Check in bulk orders (exclude cancelled status)
      const { data: bulkOrderData, error: bulkOrderError } = await supabase
        .from('bulkorder_items')
        .select('itemid, bulkno, bulkorder!inner(status)')
        .eq('itemid', itemid)
        .neq('bulkorder.status', 'cancelled');

      if (bulkOrderError) throw bulkOrderError;

      // Collect all statuses including bulk orders
      const allStatuses = [
        ...(transactionData || []).map(item => item.status),
        ...(purchaseData || []).map(item => item.status),
        ...(bookingData || []).map(item => item.status),
        ...(installmentData || []).map(item => item.status),
        ...(bulkOrderData || []).map(item => item.bulkorder.status)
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
        (transactionData && transactionData.length > 0) ||
        (purchaseData && purchaseData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (installmentData && installmentData.length > 0) ||
        (bulkOrderData && bulkOrderData.length > 0)
      );

      return {
        isUsed,
        hasCompletedStatus,
        allStatusesAreCancelled,
        hasOpenOrPendingStatus,
        statusCounts: {
          transaction: transactionData?.length || 0,
          purchase: purchaseData?.length || 0,
          booking: bookingData?.length || 0,
          installments: installmentData?.length || 0,
          bulkorders: bulkOrderData?.length || 0
        },
        allStatuses
      };
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Enhanced function to update inventory status based on usage
  const updateInventoryStatus = async (itemid, targetStatus, currentInstallmentNo) => {
    try {
      const usageInfo = await checkItemUsageAndStatus(itemid, currentInstallmentNo);
      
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

  const handleComplete = async () => {
    if (!installmentno) {
      window.alert('Installment number is missing.');
      return;
    }

    // Check if new credit is not zero and show confirmation
    const creditValue = parseFloat(currentCredit.replace(/[+-]/g, '')) || 0;
    if (creditValue !== 0) {
      const confirmWithCredit = window.confirm(
        `Warning: The new credit is RM${currentCredit}, which is not zero. Are you sure you want to mark this installment as complete?`
      );
      if (!confirmWithCredit) return;
    }

    const confirmComplete = window.confirm('Are you sure you want to mark this installment as complete?');
    if (!confirmComplete) return;

    setLoading(true);

    try {
      const { data: installment, error: fetchInstallmentError } = await supabase
        .from('installments')
        .select('itemid')
        .eq('installmentno', installmentno)
        .single();

      if (fetchInstallmentError || !installment) {
        console.error('Error fetching installment itemid:', fetchInstallmentError);
        window.alert(`Error fetching installment itemid: ${fetchInstallmentError?.message || 'Item not found'}`);
        return;
      }

      const { error: updateInventoryError } = await supabase
        .from('inventory')
        .update({ status: 'sold' })
        .eq('itemid', installment.itemid);

      if (updateInventoryError) {
        console.error('Error updating inventory status:', updateInventoryError);
        window.alert(`Error updating inventory status: ${updateInventoryError.message}`);
      }

      const { error: updateInstallmentError } = await supabase
        .from('installments')
        .update({ status: 'closed' })
        .eq('installmentno', installmentno);

      if (updateInstallmentError) {
        console.error('Error updating installment status:', updateInstallmentError);
        window.alert(`Error updating installment status: ${updateInstallmentError.message}`);
      } else {
        window.alert('Installment marked as closed and item status set to SOLD.');
        navigate('/transaction/installmentsListing');
      }
    } catch (error) {
      console.error('Error:', error);
      window.alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='bg-white rounded-md shadow-md text-sm w-[90%]'>
      <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
        <h1 className='font-semibold text-sm'>Payment Summary</h1>
        <div className='space-x-2'>
          <button 
            onClick={handleCalculate}
            disabled={isDisabled || installmentStatus === 'closed' || installmentStatus === 'cancelled'}
            className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-3 py-1 rounded ${
                        isDisabled || installmentStatus === 'closed' || installmentStatus === 'cancelled' ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
          >
            Calculate
          </button>
          <button 
            onClick={async () => {
              const confirmOpen = window.confirm('Are you sure you want to reopen this payment? This will change the status to REOPENED.');
              if (!confirmOpen) return;

              setLoading(true);

              try {
                const { data: installment, error: fetchInstallmentError } = await supabase
                  .from('installments')
                  .select('itemid')
                  .eq('installmentno', installmentno)
                  .single();

                if (fetchInstallmentError || !installment) {
                  console.error('Error fetching installment itemid:', fetchInstallmentError);
                  window.alert(`Error fetching installment itemid: ${fetchInstallmentError?.message || 'Item not found'}`);
                  return;
                }

                const itemid = installment.itemid;

                // Use enhanced inventory status checks
                const result = await updateInventoryStatus(itemid, 'reserved', installmentno);

                let statusMessage = 'Payment status changed to REOPENED successfully!';
                if (result.statusChanged) {
                  statusMessage += ` Item status updated to ${result.finalStatus.toUpperCase()}.`;
                  if (result.reason) {
                    statusMessage += ` (${result.reason})`;
                  }
                } else {
                  statusMessage += ' Item status remains unchanged as it is used elsewhere.';
                }

                const { error: updateInstallmentError } = await supabase
                  .from('installments')
                  .update({ status: 'reopened' })
                  .eq('installmentno', installmentno);

                if (updateInstallmentError) {
                  console.error('Error updating installment status:', updateInstallmentError);
                  window.alert(`Error updating installment status: ${updateInstallmentError.message}`);
                } else {
                  window.alert(statusMessage);
                  window.location.reload();
                }
              } catch (error) {
                console.error('Error:', error);
                window.alert(`Error: ${error.message}`);
              } finally {
                setLoading(false);
              }
            }}
            disabled={isDisabled || installmentStatus !== 'closed'}
            className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-3 py-1 rounded text-sm ${
              isDisabled || installmentStatus !== 'closed' ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            Open Payment
          </button>
        </div>
      </div>
      
      <div className='px-6 py-4'>
        {/* Top Section */}
        <div className='border-b pb-4 mb-4'>
          <div className='text-[12.5px]'>
            {/* 2x2 Grid for the first 4 fields */}
            <div className='grid grid-cols-2 gap-4 mb-4'>
            <div>
                <label className="block text-gray-700 mb-1">Gold Price (at the time of creation) (RM/g)</label>
                <input
                    type="text"
                    value={goldPriceAtCreation.toFixed(2)}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-1.5 w-full text-sm focus:outline-none bg-gray-100 font-semibold"
                />
            </div>

              {/* Workmanship Input */}
              <div>
                <label className="block text-gray-700 mb-1">Workmanship (RM)</label>
                <input
                  type="text"
                  value={workmanship}
                  onChange={handleWorkmanshipChange}
                  readOnly={isDisabled || installmentStatus !== 'open'}
                  className={`border border-gray-300 rounded px-3 py-1.5 w-full text-sm focus:outline-none ${
                    isDisabled || installmentStatus !== 'open' ? 'bg-gray-100 font-semibold' : ''
                  }`}
                  placeholder="0.00"
                />
              </div>

              {/* Weight Input */}
              <div>
                <label className="block text-gray-700 mb-1">Weight (g)</label>
                <input
                  type="text"
                  value={weight}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-1.5 w-full text-sm focus:outline-none bg-gray-100 font-semibold"
                />
              </div>
                {/* Total Input - Single row at bottom */}
                <div>
                    <label className="block text-gray-700 mb-1">Total (RM)</label>
                    <input
                    type="text"
                    value={total.toFixed(2)}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-1.5 w-full text-sm focus:outline-none bg-gray-100 font-semibold"
                    />
                </div>
                {/* Buttons */}
                <div className='flex justify-end space-x-2 mt-4 text-sm items-center col-span-2'>
                    <button
                    onClick={handleEdit}
                    disabled={isDisabled || installmentStatus === 'open' || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'reopened'}
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-5 py-0 rounded h-8 ${
                        isDisabled || installmentStatus === 'open' || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'reopened'
                        ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    >
                    Edit
                    </button>
                    <button
                    onClick={handleSave}
                    disabled={isDisabled || installmentStatus === 'pending' || loading || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'reopened'}
                    className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-5 py-0 rounded h-8 ${
                        isDisabled || installmentStatus === 'pending' || loading || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'reopened'
                        ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    >
                    {loading ? 'Saving...' : 'Save'}
                    </button>
                </div>

            </div>
          </div>

        </div>

        {/* Bottom Section */}
        <div className='grid grid-cols-2 gap-x-8 mt-4'>
          {/* Left Column */}
          <div>
                  <div className='flex items-center mb-3'>
                    <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>Cash Amt.</label>
                    <input
                    type='text'
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    readOnly={isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened')}
                    className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${
                      isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened') ? 'bg-gray-100 font-semibold' : ''
                    }`}
                    />
                  </div>

                  {/* QR Transfer Amount */}
            <div className='flex items-center mb-3'>
              <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>QR Transfer Amt.</label>
              <input
                type='text'
                value={qrAmount}
                onChange={(e) => setQrAmount(e.target.value)}
                readOnly={isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened')}
                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${
                  isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened') ? 'bg-gray-100 font-semibold' : ''
                }`}
              />
            </div>

            {/* Card Amount */}
            <div className='flex items-center mb-3'>
              <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>Card Amt.</label>
              <input
                type='text'
                value={cardAmount}
                onChange={(e) => setCardAmount(e.target.value)}
                readOnly={isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened')}
                className={`border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none ${
                  isDisabled || (installmentStatus !== 'pending' && installmentStatus !== 'reopened') ? 'bg-gray-100 font-semibold' : ''
                }`}
              />
            </div>
          </div>

          {/* Right Column */}
          <div>
            {/* Subtotal */}
            <div className='flex items-center mb-3'>
              <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>Subtotal (RM)</label>
              <input
                type='text'
                value={subtotal}
                readOnly
                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
              />
            </div>

            {/* Old Credit */}
            <div className='flex items-center mb-3'>
              <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>Old Credit (RM)</label>
              <input
                type='text'
                value={parseFloat(oldCredit || 0).toFixed(2)}
                readOnly
                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
              />
            </div>

          </div>
          <div></div>
            {/* Current Credit */}
            <div className='flex items-center mb-3 mt-[-30px]'>
              <label className='w-48 text-gray-700 mr-2 text-[12.5px]'>New Credit (RM)</label>
              <input
                type='text'
                value={currentCredit}
                readOnly
                className='border border-gray-300 rounded px-3 py-1.5 w-40 text-sm focus:outline-none bg-gray-100 font-semibold'
              />
            </div>

        </div>
      </div>
        <div className='bg-gray-100 border-t px-6 py-3 flex justify-between rounded-b-md shadow-md'>
          <div className='space-x-3'>
            <button 
              onClick={handleUpdatePayment}
              disabled={isDisabled || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'open'}
              className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-2 rounded text-[12.5px] ${
                        isDisabled || installmentStatus === 'closed' || installmentStatus === 'cancelled' || installmentStatus === 'open' ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
            >
              Update Payment
            </button>
          </div>
          <div>
            <button 
              onClick={handleComplete}
              disabled={isDisabled || installmentStatus === 'closed' || installmentStatus === 'open' || installmentStatus === 'cancelled'}
              className={`bg-gray-800 hover:bg-gray-900 duration-100 text-white px-5 py-2 rounded text-[12.5px] ${
                        isDisabled || installmentStatus === 'closed' || installmentStatus === 'open' || installmentStatus === 'cancelled' ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
            >
              Complete
            </button>
          </div>
        </div>
    </div>
  );
};

export default PaymentSummaryInstallment;