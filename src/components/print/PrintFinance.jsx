import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../supabaseClient';
import { useLocation } from 'react-router-dom';
import '../print/finance.css';

const PrintFinance = () => {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);

  const customername = queryParams.get('customername') || '';
  const datefrom = queryParams.get('datefrom') || '';
  const dateto = queryParams.get('dateto') || '';
  const typeParam = queryParams.get('type') || '';
  const type = useMemo(() => typeParam ? typeParam.split(',') : ['transactions', 'goldpurchase', 'installments', 'booking', 'bulkorder'], [typeParam]);
  const paymenttypeParam = queryParams.get('paymenttype') || '';
  const paymenttype = useMemo(() => paymenttypeParam ? paymenttypeParam.split(',') : ['qr transfer', 'cash', 'card'], [paymenttypeParam]);
  const createdby = queryParams.get('createdby') || '';

  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const calculateAmountAndCredit = (item) => {
    // PURCHASE: amount = 0.00, credit = -(cashamount + qramount)
    if (item && item.purchaseno) {
      const cash = parseFloat(item.cashamount || 0) || 0;
      const qr = parseFloat(item.qramount || 0) || 0;
      return { amount: 0.00, credit: parseFloat((-1 * (cash + qr)).toFixed(2)) };
    }

    // BOOKING, INSTALLMENTS, BULKORDER, TRANSACTIONS: amount = cash + qr + card, credit = 0.00
    if (
      (item && (item.bookno || item._source === 'booking')) ||
      (item && (item.installmentno || item._source === 'installment' || item._source === 'installment_payment')) ||
      (item && (item.bulkno || item._source === 'bulkorder')) ||
      (item && (item.refno || item._source === 'transaction'))
    ) {
      const cash = parseFloat(item.cashamount || 0) || 0;
      const qr = parseFloat(item.qramount || 0) || 0;
      const card = parseFloat(item.cardamount || 0) || 0;
      return { amount: parseFloat((cash + qr + card).toFixed(2)), credit: 0.00 };
    }

    // Default fallback
    return { amount: 0.00, credit: 0.00 };
  };

  const getPaymentTypes = (item) => {
    const paymentTypes = [];
    const paymentMethods = [];
    
    // Always add the original payment type if it exists
    if (item.paymenttype) {
      paymentTypes.push(item.paymenttype.toUpperCase());
    }
    
    // Add actual payment methods used (only if they're different from the original paymenttype)
    if (parseFloat(item.cashamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'cash') {
        paymentMethods.push('CASH');
      }
    }
    if (parseFloat(item.qramount || 0) > 0) {
      if (!['qr', 'qr transfer'].includes(item.paymenttype?.toLowerCase())) {
        paymentMethods.push('QR TRANSFER');
      }
    }
    if (parseFloat(item.cardamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'card') {
        paymentMethods.push('CARD');
      }
    }
    
    // Combine payment type and additional methods
    const allPaymentInfo = [...paymentTypes, ...paymentMethods];
    
    return allPaymentInfo.length > 0 ? allPaymentInfo.join(', ') : '-';
  };

  const formatCredit = (credit) => {
    if (credit === 0) return '0.00';
    return credit > 0 ? `+${credit.toFixed(2)}` : credit.toFixed(2);
  };


  const getCurrentDate = () => {
    const today = new Date();
    return today.toLocaleDateString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const formatDateTimeMY = (input) => {
    if (!input) return '-';
    const date = new Date(input);
    if (isNaN(date)) return '-';
    return date.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).replace(',', '');
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setError(null);
        setData([]);

        const filters = (query, table) => {
          if (customername.trim() !== '') query = query.ilike('customername', `%${customername}%`);
          if (datefrom && dateto) query = query.gte('paymenttime', datefrom).lte('paymenttime', dateto);
          else {
            if (datefrom) query = query.gte('paymenttime', datefrom);
            if (dateto) query = query.lte('paymenttime', dateto);
          }
          // Apply fixed status filters per table
          if (table === 'installments') {
            query = query.in('status', ['closed', 'pending', 'reopened']);
          } else if (table === 'transaction' || table === 'purchase') {
            query = query.eq('status', 'closed');
          } else if (table === 'booking') {
            query = query.in('status', ['closed']);
          } else if (table === 'bulkorder') {
            query = query.eq('status', 'closed');
          }
          if (createdby.trim() !== '') query = query.eq('employeecreated', createdby);
          return query;
        };

        const fetchTable = async (table) => {
          let query = supabase.from(table).select(`*, inventory:itemid ( name )`);
          query = filters(query, table);
          const { data, error } = await query
            .order('date', { ascending: false })
            .order('paymenttime', { ascending: false });
          if (error) throw error;
          let filtered = data || [];
          if (paymenttype && paymenttype.length > 0) {
            filtered = filtered.filter(row => {
              // For purchase: only cashamount and qramount
              if (table === 'purchase') {
                let match = false;
                if (paymenttype.includes('cash') && parseFloat(row.cashamount || 0)) match = true;
                if (paymenttype.includes('qr transfer') && parseFloat(row.qramount || 0)) match = true;
                return match;
              } else {
                let match = false;
                if (paymenttype.includes('cash') && parseFloat(row.cashamount || 0)) match = true;
                if (paymenttype.includes('qr transfer') && parseFloat(row.qramount || 0)) match = true;
                if (paymenttype.includes('card') && parseFloat(row.cardamount || 0)) match = true;
                return match;
              }
            });
          }
          return filtered;
        };

        const fetchInstallments = async () => {
          // For installments, filter by paymenttime and payment type (by amount columns) from installments_payment table
          let paymentQuery = supabase.from('installments_payment').select('*');
          if (datefrom && dateto) {
            paymentQuery = paymentQuery.gte('paymenttime', datefrom).lte('paymenttime', dateto);
          } else {
            if (datefrom) paymentQuery = paymentQuery.gte('paymenttime', datefrom);
            if (dateto) paymentQuery = paymentQuery.lte('paymenttime', dateto);
          }
          const { data: allPaymentsRaw, error: paymentError } = await paymentQuery.order('paymenttime', { ascending: false });
          if (paymentError) throw paymentError;

          // Filter payments by selected paymenttype(s) using amount columns only
          let allPayments = allPaymentsRaw || [];
          if (paymenttype && paymenttype.length > 0) {
            allPayments = allPayments.filter(p => {
              let match = false;
              if (paymenttype.includes('cash') && parseFloat(p.cashamount || 0)) match = true;
              if (paymenttype.includes('qr transfer') && parseFloat(p.qramount || 0)) match = true;
              if (paymenttype.includes('card') && parseFloat(p.cardamount || 0)) match = true;
              return match;
            });
          }

          // Get unique installment numbers from filtered payments
          const paymentInstallmentNos = [...new Set(allPayments.map(p => p.installmentno).filter(Boolean))];
          if (paymentInstallmentNos.length === 0) return [];

          // Fetch all installments for those installmentnos, EXCLUDING status 'cancelled'
          let query = supabase.from('installments').select(`*, inventory:itemid ( name )`).in('installmentno', paymentInstallmentNos).not('status', 'eq', 'cancelled');
          if (customername.trim() !== '') {
            query = query.ilike('customername', `%${customername}%`);
          }
          if (createdby.trim() !== '') {
            query = query.eq('employeecreated', createdby);
          }
          const { data: instData, error: instError } = await query.order('date', { ascending: false });
          if (instError) throw instError;
          if (!instData || instData.length === 0) return [];

          // Group payments by installmentno for easy lookup
          const paymentsByInstallment = (allPayments || []).reduce((acc, p) => {
            const key = p.installmentno;
            if (!acc[key]) acc[key] = [];
            acc[key].push(p);
            return acc;
          }, {});

          const results = [];
          for (const inst of instData) {
            const payments = paymentsByInstallment[inst.installmentno] || [];
            for (const p of payments) {
              results.push({
                ...inst,
                cashamount: parseFloat(p.cashamount || 0) || 0,
                qramount: parseFloat(p.qramount || 0) || 0,
                cardamount: parseFloat(p.cardamount || 0) || 0,
                paymenttime: p.paymenttime || inst.paymenttime || null,
                refno: inst.installmentno,
                _source: 'installment_payment',
              });
            }
          }

          return results;
        };

        const fetchBulkOrders = async () => {
          // Fetch bulk orders applying the same filters
          let query = supabase.from('bulkorder').select('*');
          query = filters(query, 'bulkorder');
          const { data: bulkData, error: bulkError } = await query.order('date', { ascending: false });
          if (bulkError) throw bulkError;

          if (!bulkData || bulkData.length === 0) return [];

          // Collect bulknos from closed bulk orders and fetch all related items in one call
          const bulkNos = bulkData.map(b => b.bulkno);
          const { data: allItems } = await supabase
            .from('bulkorder_items')
            .select('*, inventory:itemid ( name )')
            .in('bulkno', bulkNos)
            .order('bulkno', { ascending: false });

          // Group items by bulkno for easy lookup
          const itemsByBulk = (allItems || []).reduce((acc, item) => {
            const key = item.bulkno;
            if (!acc[key]) acc[key] = [];
            acc[key].push(item);
            return acc;
          }, {});

          const results = [];

          for (const bulk of bulkData) {
            // Payment type filtering for bulkorder: check cashamount, qramount, cardamount
            let includeBulk = true;
            if (paymenttype && paymenttype.length > 0) {
              includeBulk = false;
              if (paymenttype.includes('cash') && parseFloat(bulk.cashamount || 0)) includeBulk = true;
              if (paymenttype.includes('qr transfer') && parseFloat(bulk.qramount || 0)) includeBulk = true;
              if (paymenttype.includes('card') && parseFloat(bulk.cardamount || 0)) includeBulk = true;
            }
            if (!includeBulk) continue;

            const items = itemsByBulk[bulk.bulkno] || [];

            if (items.length > 0) {
              // create one report row per item
              for (const item of items) {
                results.push({
                  ...bulk,
                  // include item-specific data
                  inventory: item.inventory,
                  itemid: item.itemid,
                  quantity: item.quantity,
                  refno: bulk.bulkno,
                  _source: 'bulkorder',
                });
              }
            } else {
              // no items: include single row
              results.push({
                ...bulk,
                refno: bulk.bulkno,
                _source: 'bulkorder',
              });
            }
          }

          return results;
        };

        let results = [];
        const fetchPromises = [];
        
        if (type.includes('transactions')) {
          fetchPromises.push(fetchTable('transaction').then(data => data.map(item => ({ ...item, _source: 'transaction' }))));
        }
        if (type.includes('goldpurchase')) {
          fetchPromises.push(fetchTable('purchase').then(data => data.map(item => ({ ...item, _source: 'purchase' }))));
        }
        if (type.includes('installments')) {
          fetchPromises.push(fetchInstallments().then(data => data.map(item => ({ ...item, _source: 'installment' }))));
        }
        if (type.includes('booking')) {
          // Fetch bookings, then fetch booking_items for those bookings, but only show one row per booking (bookno), combining all item names
          fetchPromises.push((async () => {
            let bookingQuery = supabase.from('booking').select('*');
            bookingQuery = filters(bookingQuery, 'booking');
            const { data: bookings, error: bookingError } = await bookingQuery
              .order('date', { ascending: false })
              .order('paymenttime', { ascending: false });
            if (bookingError) throw bookingError;
            if (!bookings || bookings.length === 0) return [];

            // Fetch all booking_items for these bookings, including inventory name
            const booknos = bookings.map(b => b.bookno);
            let namesMap = {};
            if (booknos.length > 0) {
              const { data: items, error: itemsError } = await supabase
                .from('booking_items')
                .select('bookno, inventory(name)')
                .in('bookno', booknos);
              if (itemsError) throw itemsError;
              // Map bookno to array of item names
              namesMap = (items || []).reduce((acc, cur) => {
                if (!acc[cur.bookno]) acc[cur.bookno] = [];
                acc[cur.bookno].push(cur.inventory?.name || 'N/A');
                return acc;
              }, {});
            }

            // One report row per booking, with all item names joined
            const results = bookings.map(booking => ({
              ...booking,
              inventory: { name: (namesMap[booking.bookno] || []).join(', ') },
              refno: booking.bookno,
              _source: 'booking',
            }));
            return results;
          })());
        }
        if (type.includes('bulkorder')) {
          fetchPromises.push(fetchBulkOrders().then(data => data.map(item => ({ ...item, _source: 'bulkorder' }))));
        }
        
        if (fetchPromises.length > 0) {
          const allResults = await Promise.all(fetchPromises);
          results = allResults.flat();
        }

        // Ensure overall ordering: date desc, then paymenttime desc
        // results.sort((a, b) => {
        //   const dateA = new Date(a.date || 0).getTime();
        //   const dateB = new Date(b.date || 0).getTime();
        //   if (dateA !== dateB) return dateB - dateA;
        //   const timeA = new Date(a.paymenttime || 0).getTime();
        //   const timeB = new Date(b.paymenttime || 0).getTime();
        //   return timeB - timeA;
        // });
        // Sort results by paymenttime only (descending)
        results.sort((a, b) => {
          const timeA = new Date(a.paymenttime || 0).getTime();
          const timeB = new Date(b.paymenttime || 0).getTime();
          return timeB - timeA;
        });

        setData(results);
      } catch (err) {
        setError(err.message);
        console.error('Error fetching data:', err);
      }
    };

    fetchData();
  }, [customername, datefrom, dateto, type, paymenttype, createdby]);

  // Group bulk order items by bulkno for display
  const processDataForDisplay = (data) => {
    const processedData = [];
    const bulkGroups = {};
    let displayIndex = 0;
    
    // First, group bulk order items by bulkno and assign display indices
    data.forEach((item, index) => {
      if (item._source === 'bulkorder' && item.bulkno) {
        if (!bulkGroups[item.bulkno]) {
          bulkGroups[item.bulkno] = {
            items: [],
            displayIndex: displayIndex++,
            originalIndex: index
          };
        }
        bulkGroups[item.bulkno].items.push({ ...item, originalIndex: index });
      } else {
        processedData.push({ 
          ...item, 
          originalIndex: index, 
          displayIndex: displayIndex++,
          isGrouped: false 
        });
      }
    });
    
    // Add grouped bulk items as single rows with combined item names
    Object.values(bulkGroups).forEach(group => {
      const firstItem = group.items[0];
      const combinedItemNames = group.items
        .map(item => item.inventory?.name || '')
        .filter(name => name)
        .join(', ');
      
      processedData.push({
        ...firstItem,
        displayIndex: group.displayIndex,
        originalIndex: group.originalIndex,
        combinedItemNames: combinedItemNames,
        isGrouped: true,
        isSingleRow: true
      });
    });
    
    // Sort by original index to maintain order
    return processedData.sort((a, b) => a.originalIndex - b.originalIndex);
  };

  const processedData = processDataForDisplay(data);

  // Calculate total amounts and credits using processed data to avoid double counting bulk orders
  const totals = processedData.reduce((acc, item) => {
    const { amount, credit } = calculateAmountAndCredit(item);
    acc.totalAmount += amount;
    acc.totalCredit += credit;
    return acc;
  }, { totalAmount: 0, totalCredit: 0 });

  // Breakdown totals by payment method using processed data
  const paymentBreakdown = processedData.reduce((acc, item) => {
    // Ignore purchase rows when calculating collected amounts
    if (item && (item._source === 'purchase' || item.purchaseno)) return acc;
    acc.cash += parseFloat(item.cashamount || 0) || 0;
    acc.qr += parseFloat(item.qramount || 0) || 0;
    acc.card += parseFloat(item.cardamount || 0) || 0;
    return acc;
  }, { cash: 0, qr: 0, card: 0 });
  
  const totalPayments = paymentBreakdown.cash + paymentBreakdown.qr + paymentBreakdown.card;

  // Credit breakdown (for purchases only): sum cash and qr used as credit/deductions
  const creditBreakdown = processedData.reduce((acc, item) => {
    if (item && item.purchaseno) {
      acc.cash += parseFloat(item.cashamount || 0) || 0;
      acc.qr += parseFloat(item.qramount || 0) || 0;
    }
    return acc;
  }, { cash: 0, qr: 0 });

  // totals.totalCredit contains the summed credit values (negative when deductions exist)
  const totalCreditDeducted = parseFloat(totals.totalCredit || 0);
  const totalCollection = Number(totalPayments) + Number(totalCreditDeducted);

  useEffect(() => {
    if (data.length === 0) return;

    const printTimeout = setTimeout(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    }, 500);

    const afterPrint = () => {
      window.close();
    };

    window.addEventListener('afterprint', afterPrint);

    return () => {
      clearTimeout(printTimeout);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, [data]);

  return (
    <div className="bg-white min-h-screen" style={{ backgroundColor: 'white' }}>
      <div className="print-container font-sans p-6" style={{ padding: '24px', fontFamily: 'Arial, sans-serif', backgroundColor: 'white' }}>
        {/* Header */}
        <div className="text-center mb-4">
          <h1 className="text-3xl font-bold text-black">PERTUKANGAN EMAS ALIFF</h1>
          <h2 className="text-2xl font-bold text-black">PAYMENT COLLECTION</h2>
        </div>

        <div className="flex justify-between text-sm mb-4">
          <div>
            <p><span className="font-semibold">Date from:</span> <span className="uppercase">{formatDateTimeMY(datefrom)}</span></p>
            <p><span className="font-semibold">Date to:</span> <span className="uppercase">{formatDateTimeMY(dateto) || formatDateTimeMY(datefrom)}</span></p>
          </div>
          <div>
            <p>Print Date: {getCurrentDate()}</p>
            <p>Print Time: {getCurrentTime()}</p>
          </div>
        </div>

        {/* Table */}
        <div className="mb-4">
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white border-b border-t border-black text-xs">
              <thead>
                <tr className="border-b border-black">
                  <th className="py-2 px-2 text-left font-medium text-black">No.</th>
                  <th className="py-2 px-2 text-left font-medium text-black">ID</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Customer Name</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Item</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Payment Type</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Date Created</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Date & Time Pay</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Amount</th>
                  <th className="py-2 px-2 text-left font-medium text-black">Credit</th>
                </tr>
              </thead>
              <tbody>
                {processedData.map((item, index) => {
                  const { amount, credit } = calculateAmountAndCredit(item);
                  
                  return (
                    <tr
                      key={`${item.refno || item.purchaseno || item.bookno || item.bulkno}-${index}`}
                      className="uppercase border-b"
                    >
                      {/* No. */}
                      <td className="py-2 px-2">
                        {item.displayIndex + 1}
                      </td>
                      
                      {/* ID */}
                      <td className="py-2 px-2">
                        {item.refno || item.purchaseno || item.bookno || item.bulkno || ''}
                      </td>
                      
                      {/* Customer Name */}
                      <td className="py-2 px-2">
                        {item.customername}
                      </td>
                      
                      {/* Item - combined for bulk orders */}
                      <td className="py-2 px-2">
                        {item.isGrouped && item.combinedItemNames ? item.combinedItemNames : (item.inventory?.name || '')}
                      </td>
                      
                      {/* Payment Type */}
                      <td className="py-2 px-2">
                        {getPaymentTypes(item)}
                      </td>
                      
                      {/* Date Created */}
                      <td className="py-2 px-2">
                        {formatDateTimeMY(item.date)}
                      </td>
                      
                      {/* Date & Time Pay */}
                      <td className="py-2 px-2">
                        {formatDateTimeMY(item.paymenttime)}
                      </td>
                      
                      {/* Amount */}
                      <td className="py-2 px-2">
                        {amount.toFixed(2)}
                      </td>
                      
                      {/* Credit */}
                      <td className="py-2 px-2">
                        {formatCredit(credit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>        {/* Summary Section */}
        <div className="flex justify-end mb-4">
          <div className="flex space-x-4">
            {/* Total Amount Collected */}
            <div className="w-64">
              <div className="border border-black px-4 py-2">
                <h4 className="text-sm font-semibold text-black mb-3">Total Amount Collected</h4>
                <div className="flex justify-between mb-2">
                  <span className="text-xs text-black">Total Cash (RM):</span>
                  <span className="text-xs">{paymentBreakdown.cash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="text-xs text-black">Total QR Transfer (RM):</span>
                  <span className="text-xs">{paymentBreakdown.qr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="text-xs text-black">Total Card (RM):</span>
                  <span className="text-xs">{paymentBreakdown.card.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-2">
                  <span className="text-sm text-black">Total Amount (RM):</span>
                  <span className="text-sm text-black">{totalPayments.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Total Credit Deducted */}
            <div className="w-64">
              <div className="border border-black px-4 py-2">
                <h4 className="text-sm font-semibold text-black mb-3">Total Credit Deducted</h4>
                <div className="flex justify-between mb-2">
                  <span className="text-xs text-black">Total Cash (RM):</span>
                  <span className="text-xs">{creditBreakdown.cash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="text-xs text-black">Total QR Transfer (RM):</span>
                  <span className="text-xs">{creditBreakdown.qr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-2">
                  <span className="text-sm text-black">Total Credit Deducted (RM):</span>
                  <span className="text-sm text-black">{totalCreditDeducted.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Total Collection */}
        <div className="flex justify-end mb-6">
          <div className="w-80">
            <div className="border border-black px-5 py-2">
              <div className="flex justify-between font-bold">
                <span className="text-lg text-black">Total Collection (RM):</span>
                <span className="text-lg text-black">{totalCollection.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

  
        {/* Page number */}
        <div className="text-right text-sm mt-2 mb-10">End of Report</div>

        {error && <div className="text-red-500 text-sm">{error}</div>}
      </div>
    </div>
  );
};

export default PrintFinance;
