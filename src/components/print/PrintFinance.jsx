import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { useLocation } from 'react-router-dom';
import '../print/finance.css';

const PrintFinance = () => {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);

  const customername = queryParams.get('customername') || '';
  const datefrom = queryParams.get('datefrom') || '';
  const dateto = queryParams.get('dateto') || '';
  const type = queryParams.get('type') || 'all';
  const paymenttype = queryParams.get('paymenttype') || '';
  const createdby = queryParams.get('createdby') || '';

  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const calculateAmountAndCredit = (item) => {
    // If this is a purchase row (has purchaseno) apply purchase-specific rules
    if (item && item.purchaseno) {
      const paidCashQr = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0);
      const total = parseFloat(item.total || 0) || 0;
      const amount = parseFloat((total - paidCashQr).toFixed(2));
      // Put sum(cash+qr) into credit with inverted sign per requirements
      const credit = parseFloat((-paidCashQr).toFixed(2));
      return { amount, credit };
    }

    // If this is an installment row (including individual installment payments),
    // amount = cash + qr + card, credit = 0.00
    if (item && (item.installmentno || item._source === 'installment' || item._source === 'installment_payment')) {
      const amount = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0) + (parseFloat(item.cardamount || 0) || 0);
      return { amount: parseFloat(amount.toFixed(2)), credit: 0.00 };
    }

    // Transactions and other non-purchase rows: amount = cash + qr + card, credit = 0.00
    const amount = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0) + (parseFloat(item.cardamount || 0) || 0);
    return { amount: parseFloat(amount.toFixed(2)), credit: 0.00 };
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
    return `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${today.getFullYear()}`;
  };

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  };

  const formatDateTimeMY = (input) => {
    if (!input) return '-';
    const date = new Date(input);
    if (isNaN(date)) return '-';
    return date.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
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
          if (datefrom && dateto) query = query.gte('date', datefrom).lte('date', dateto);
          else {
            if (datefrom) query = query.gte('date', datefrom);
            if (dateto) query = query.lte('date', dateto);
          }
          if (paymenttype && paymenttype !== 'all') query = query.eq('paymenttype', paymenttype);
          // Apply fixed status filters per table
          if (table === 'installments') {
            query = query.in('status', ['closed', 'pending', 'reopened']);
          } else if (table === 'transaction' || table === 'purchase') {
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
          return data || [];
        };

        const fetchInstallments = async () => {
          let query = supabase.from('installments').select(`*, inventory:itemid ( name )`);
          query = filters(query, 'installments');
          const { data: instData, error: instError } = await query.order('date', { ascending: false });
          if (instError) throw instError;
          if (!instData || instData.length === 0) return [];

          const installmentNos = instData.map(i => i.installmentno);
          const { data: allPayments } = await supabase
            .from('installments_payment')
            .select('*')
            .in('installmentno', installmentNos)
            .order('paymenttime', { ascending: false });

          const paymentsByInstallment = (allPayments || []).reduce((acc, p) => {
            const key = p.installmentno;
            if (!acc[key]) acc[key] = [];
            acc[key].push(p);
            return acc;
          }, {});

          const results = [];
          for (const inst of instData) {
            const payments = paymentsByInstallment[inst.installmentno] || [];
            if (payments.length > 0) {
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
            } else {
              results.push({
                ...inst,
                cashamount: 0,
                qramount: 0,
                cardamount: 0,
                paymenttime: inst.paymenttime || null,
                refno: inst.installmentno,
                _source: 'installment',
              });
            }
          }

          return results;
        };

        let results = [];
        if (type === 'all') {
          const [transactionData, purchaseData, installmentsData] = await Promise.all([
            fetchTable('transaction'),
            fetchTable('purchase'),
            fetchInstallments(),
          ]);
          results = [
            ...transactionData.map((item) => ({ ...item, _source: 'transaction' })),
            ...purchaseData.map((item) => ({ ...item, _source: 'purchase' })),
            ...installmentsData.map((item) => ({ ...item, _source: 'installment' })),
          ];
        } else if (type === 'transactions') {
          results = await fetchTable('transaction');
        } else if (type === 'goldpurchase') {
          results = await fetchTable('purchase');
        } else if (type === 'installments') {
          results = await fetchInstallments();
        } else {
          results = [];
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

  // Calculate total amounts and credits
  const totals = data.reduce((acc, item) => {
    const { amount, credit } = calculateAmountAndCredit(item);
    acc.totalAmount += amount;
    acc.totalCredit += credit;
    return acc;
  }, { totalAmount: 0, totalCredit: 0 });

  // Breakdown totals by payment method
  const paymentBreakdown = data.reduce((acc, item) => {
    // Ignore purchase rows when calculating collected amounts
    if (item && (item._source === 'purchase' || item.purchaseno)) return acc;
    acc.cash += parseFloat(item.cashamount || 0) || 0;
    acc.qr += parseFloat(item.qramount || 0) || 0;
    acc.card += parseFloat(item.cardamount || 0) || 0;
    return acc;
  }, { cash: 0, qr: 0, card: 0 });
  
  const totalPayments = paymentBreakdown.cash + paymentBreakdown.qr + paymentBreakdown.card;

  // Credit breakdown (for purchases only): sum cash and qr used as credit/deductions
  const creditBreakdown = data.reduce((acc, item) => {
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
    <div className="print-finance print-container font-sans p-6">
      {/* Header */}
      <div className="text-center mt-4 mb-8">
        <h1 className="text-2xl font-bold">PERTUKANGAN EMAS ALIFF</h1>
        <h2 className="text-lg font-semibold">PAYMENT COLLECTION</h2>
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
      <div className="table-wrapper print-table mb-0">
        <table className="w-full text-xs border-collapse table-fixed">
          <thead>
            <tr className="border-y-[1.5px] border-black">
              <th className="text-left py-2 px-1 w-8 break-words">No.</th>
              <th className="text-left py-2 px-1 w-20 break-words">ID</th>
              <th className="text-left py-2 px-1 w-24 break-words">Customer Name</th>
              <th className="text-left py-2 px-1 w-20 break-words">Item</th>
              <th className="text-left py-2 px-1 w-24 break-words">Payment Type</th>
              <th className="text-left py-2 px-1 w-20 break-words">Date Created</th>
              <th className="text-left py-2 px-1 w-16 break-words">Date & Time Pay</th>
              <th className="text-left py-2 px-1 w-16 break-words">Amount</th>
              <th className="text-left py-2 px-1 w-16 break-words">Credit</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => {
              const { amount, credit } = calculateAmountAndCredit(item);
              return (
                <tr
                  key={index}
                  className="break-inside-avoid uppercase border-b border-gray-300 align-top"
                  style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                >
                  <td className="px-1 py-2 break-words max-w-0">{index + 1}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.refno || item.purchaseno || ''}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.customername}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.inventory?.name}</td>
                  <td className="px-1 py-2 break-words max-w-0">{getPaymentTypes(item)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatDateTimeMY(item.date)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatDateTimeMY(item.paymenttime)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{amount.toFixed(2)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatCredit(credit)}</td>
                </tr>
                
              );
            })}
                        {data.map((item, index) => {
              const { amount, credit } = calculateAmountAndCredit(item);
              return (
                <tr
                  key={index}
                  className="break-inside-avoid uppercase border-b border-gray-300 align-top"
                  style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                >
                  <td className="px-1 py-2 break-words max-w-0">{index + 1}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.refno || item.purchaseno || ''}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.customername}</td>
                  <td className="px-1 py-2 break-words max-w-0">{item.inventory?.name}</td>
                  <td className="px-1 py-2 break-words max-w-0">{getPaymentTypes(item)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatDateTimeMY(item.date)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatDateTimeMY(item.paymenttime)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{amount.toFixed(2)}</td>
                  <td className="px-1 py-2 break-words max-w-0">{formatCredit(credit)}</td>
                </tr>
              );
            })}

          </tbody>
        </table>
      </div>

            {/* Footer: two side-by-side tables */}
      <div className="text-right text-sm mt-4 border-t-2 pt-2 font-semibold">
        <div className="mb-3 flex justify-end space-x-8">
          {/* Total Amount Collected */}
          <table className="text-sm border-2 border-black w-80" style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
            <thead>
              <tr><th className="px-4 py-2 font-medium">Total Amount Collected</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-4 py-2 flex justify-between"><span>Total Cash (RM):</span><span className="font-semibold">{paymentBreakdown.cash.toFixed(2)}</span></td>
              </tr>
              <tr>
                <td className="px-4 py-2 flex justify-between"><span>Total QR Transfer (RM):</span><span className="font-semibold">{paymentBreakdown.qr.toFixed(2)}</span></td>
              </tr>
              <tr>
                <td className="px-4 py-2 flex justify-between"><span>Total Card (RM):</span><span className="font-semibold">{paymentBreakdown.card.toFixed(2)}</span></td>
              </tr>
              <tr>
                <td className="px-4 py-2 border-t border-black flex justify-between"><span>Total Amount (RM):</span><span className="font-semibold">{totalPayments.toFixed(2)}</span></td>
              </tr>
            </tbody>
          </table>

          {/* Total Credit Deducted */}
          <table className="text-sm border-2 border-black w-80" style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
            <thead>
              <tr><th className="px-4 py-2 font-medium">Total Credit Deducted</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-4 py-2 flex justify-between"><span>Total Cash (RM):</span><span className="font-semibold">{creditBreakdown.cash.toFixed(2)}</span></td>
              </tr>
              <tr>
                <td className="px-4 py-2 flex justify-between"><span>Total QR Transfer (RM):</span><span className="font-semibold">{creditBreakdown.qr.toFixed(2)}</span></td>
              </tr>
              <tr>
                <td className="px-4 py-2 border-t border-black flex justify-between"><span>Total Credit Deducted (RM):</span><span className="font-semibold">{totalCreditDeducted.toFixed(2)}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className='text-lg'>Total Collection (RM): {totalCollection.toFixed(2)}</div>
      </div>

  
      {/* Page number */}
      <div className="text-right text-sm mt-2 mb-10">End of Report</div>

      {error && <div className="text-red-500 text-sm">{error}</div>}
    </div>
  );
};

export default PrintFinance;
