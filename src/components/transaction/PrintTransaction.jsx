import React, { useRef, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import logoImage from '../assets/logo-transparent.png';

const PrintTransaction = () => {
  const [transactionData, setTransactionData] = useState(null);
  const [goldPrice, setGoldPrice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const invoiceRef = useRef(null);
  const search = new URLSearchParams(useLocation().search);
  const refno = search.get("RefNo");

  // Remove the original gold price fetch effect since we're now fetching it within the transaction data effect

  // Fetch transaction data from database
  useEffect(() => {
    if (!refno) {
      setError('No reference number provided');
      setLoading(false);
      return;
    }

    const fetchTransactionData = async () => {
      try {
        const { data, error } = await supabase
          .from('transaction')
          .select('*, inventory(*)')
          .ilike('refno', refno)
          .limit(1)
          .single();

        if (error) {
          setError(error.message);
        } else {
          setTransactionData(data);
          
          // Fetch gold price using timeofprice from transaction table
          if (data.timeofprice) {
            const { data: goldPriceData, error: goldPriceError } = await supabase
              .from('goldprice_transaction')
              .select('price')
              .eq('priceid', data.timeofprice)
              .single();

            if (goldPriceError) {
              console.error('Error fetching gold price:', goldPriceError);
              setGoldPrice(0);
            } else {
              setGoldPrice(goldPriceData.price || 0);
            }
          } else {
            setGoldPrice(0);
          }
        }
      } catch (err) {
        setError('Error fetching transaction data');
      } finally {
        setLoading(false);
      }
    };

    fetchTransactionData();
  }, [refno]);
  
  // Function to handle print
  const handlePrint = () => {
    const printContents = invoiceRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    
    const printStyles = `
    @page {
        size: A5 landscape;
        margin: 0;
    }
    html, body {
        margin: 0;
        padding: 5px 10px;
        height: 100%;
    }
    .print-container {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
    }
    `;
    
    document.body.innerHTML = `
      <style>${printStyles}</style>
      <div class="print-container">${printContents}</div>
    `;
    
    window.print();
    
    // Restore original content after printing
    document.body.innerHTML = originalContents;
    
    // Reattach event handlers by forcing a re-render
    window.location.reload();
  };

  // Auto-trigger print dialog when component mounts and data is loaded
  useEffect(() => {
    if (transactionData && goldPrice && !loading) {
      const printTimeout = setTimeout(() => {
        handlePrint();
      }, 500);

      const afterPrint = () => {
        window.close();
      };

      window.addEventListener('afterprint', afterPrint);

      return () => {
        clearTimeout(printTimeout);
        window.removeEventListener('afterprint', afterPrint);
      };
    }
  }, [transactionData, goldPrice, loading]);

  // Format date function
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB'); // DD/MM/YYYY format
  };


  // Show loading or error states
  if (loading) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg">Loading transaction data...</p>
        </div>
      </div>
    );
  }

  if (error || !transactionData) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg text-red-600">Error: {error || 'Transaction not found'}</p>
        </div>
      </div>
    );
  }

  // Calculate gold price for the item
  const calculateGoldPrice = () => {
    const weight = parseFloat(transactionData.inventory?.weight) || 0;
    const price = parseFloat(goldPrice) || 0;
    return (weight * price).toFixed(2);
  };

  // Structure data from database for use in the invoice
  const invoiceData = {
    referenceNumber: transactionData.refno || '',
    date: formatDate(transactionData.date),
    customerName: (transactionData.customername || '').toUpperCase(),
    itemType: transactionData.inventory?.type || '',
    purity: transactionData.inventory?.purity || '',
    itemCode: transactionData.inventory?.itemid || '',
    itemDescription: (transactionData.inventory?.name || '').toUpperCase(),
    weight: parseFloat(transactionData.inventory?.weight || 0).toFixed(2),
    pricePerGram: parseFloat(goldPrice || 0).toFixed(2),
    goldPrice: calculateGoldPrice(),
    workmanship: parseFloat(transactionData.workmanship || 0).toFixed(2),
    makingcharges: parseFloat(transactionData.inventory?.makingcharges || 0).toFixed(2),
    total: (parseFloat(calculateGoldPrice()) + parseFloat(transactionData.workmanship || 0) + parseFloat(transactionData.inventory?.makingcharges || 0)).toFixed(2),
    salesperson: transactionData.employeecreated || '',
    paymentType: transactionData.paymenttype ? transactionData.paymenttype.charAt(0).toUpperCase() + transactionData.paymenttype.slice(1) : 'Cash',
    dailyGoldRate: parseFloat(goldPrice || 0).toFixed(2),

    cashamount: parseFloat(transactionData.cashamount || 0).toFixed(2),
    qramount: parseFloat(transactionData.qramount || 0).toFixed(2),
    cardamount: parseFloat(transactionData.cardamount || 0).toFixed(2),
  };

  const calculatePaymentTotal = () => {
    const cashAmount = parseFloat(invoiceData.cashamount || 0);
    const qrAmount = parseFloat(invoiceData.qramount || 0);
    const cardAmount = parseFloat(invoiceData.cardamount || 0);
    return (cashAmount + qrAmount + cardAmount).toFixed(2);
  };

  const calculateCreditBalance = () => {
    const totalAmount = parseFloat(invoiceData.total);
    const paymentTotal = parseFloat(calculatePaymentTotal());
    const credit = paymentTotal - totalAmount;
    return credit.toFixed(2);
  };

  return (
    <div className="bg-white w-full h-full flex justify-center items-center p-2">
      {/* A5 Landscape Container */}
      <div ref={invoiceRef} className="w-[210mm] min-h-[148mm] bg-white shadow-md rounded-md overflow-hidden flex flex-col">
        {/* Invoice Header - Reduced padding */}
        <div className="flex justify-between items-center p-2 border-b border-gray-200">
          <div className="flex items-center">
            <img src={logoImage} alt="Pertukangan Emas Aliff" className="h-12 mr-3" />
            <div>
              <h1 className="text-2xl font-bold text-gray-700">Pertukangan Emas Aliff</h1>
              <p className="text-xs text-gray-500">Jewelry Repair Services</p>
              <p className="text-xs text-gray-500">Tel: 019-5557417</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold text-[#059669]">SALES INVOICE</h2>
            <p className="text-xs text-gray-500">Ref: {invoiceData.referenceNumber}</p>
            <p className="text-xs text-gray-500">Date: {invoiceData.date}</p>
          </div>
        </div>

        {/* Invoice Body - With flex-grow to push footer to bottom */}
        <div className="pb-2 pl-2 pr-2 flex-grow flex flex-col">
          {/* Customer and Information Row - Combined and compacted */}
          <div className="flex justify-between mb-0">
            <div className="w-1/2 pr-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex mb-1">
                  <span className="text-xs font-medium text-gray-500 w-20">Customer:</span>
                  <span className="text-xs font-semibold">{invoiceData.customerName.toUpperCase()}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Item Type:</span>
                  <span className="text-xs">{invoiceData.itemType.toUpperCase()}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Purity:</span>
                  <span className="text-xs">{invoiceData.purity}</span>
                </div>
              </div>
            </div>
            <div className="w-1/2 pl-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Salesperson:</span>
                  <span className="text-xs">{invoiceData.salesperson.toUpperCase()}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Payment:</span>
                  <span className="text-xs">{invoiceData.paymentType.toUpperCase()}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Gold Rate:</span>
                  <span className="text-xs">RM {invoiceData.dailyGoldRate}/gram</span>
                </div>
              </div>
            </div>
          </div>

          {/* Item Details - Reduced vertical spacing */}
          <div className="mb-1">
            <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200 table-fixed">
                <thead>
                    <tr className="bg-gray-100">
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Item Code</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words w-32">Description</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Weight (g)</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">RM/gram</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Gold Price</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Workmanship</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Total (RM)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{invoiceData.itemCode}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words w-32">{invoiceData.itemDescription}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{invoiceData.weight}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{invoiceData.pricePerGram}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{invoiceData.goldPrice}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{invoiceData.workmanship}</td>
                    <td className="py-1 px-2 text-xs font-bold border-t border-gray-200 whitespace-normal break-words">{invoiceData.total}</td>
                    </tr>
                </tbody>
                </table>
            </div>
          </div>
          
          {/* Notes Section - Same style as PrintPurchase */}
          {transactionData.notes && (
            <div className="mb-0">
              <h3 className="text-xs font-semibold text-gray-600 mb-0">Notes</h3>
              <div className="bg-gray-50 p-0 rounded-md">
                <p className="text-xs leading-tight">{transactionData.notes.toUpperCase()}</p>
              </div>
            </div>
          )}

          {/* Payment Summary - Right aligned and compact */}
          <div className="flex justify-end mb-0">
            <div className="w-1/3">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Subtotal:</span>
                  <span className="text-xs">RM {invoiceData.goldPrice}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Workmanship:</span>
                  <span className="text-xs">RM {invoiceData.workmanship}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs font-medium text-gray-500">Making Charges:</span>
                  <span className="text-xs">RM {parseFloat(invoiceData.makingcharges || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Details */}
          <div className="flex justify-end">
            <div className="w-1/3">
              <div className="bg-blue-50 pb-2 pr-2 pl-2 rounded-md">
                <h4 className="text-xs font-semibold text-gray-700 mb-1">Payment Breakdown:</h4>
                {invoiceData.cashamount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">Cash:</span>
                    <span className="text-xs">RM {parseFloat(invoiceData.cashamount).toFixed(2)}</span>
                  </div>
                )}
                {invoiceData.qramount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">QR Transfer:</span>
                    <span className="text-xs">RM {parseFloat(invoiceData.qramount).toFixed(2)}</span>
                  </div>
                )}
                {invoiceData.cardamount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">Card:</span>
                    <span className="text-xs">RM {parseFloat(invoiceData.cardamount).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold">
                  <span className="text-xs text-gray-700">TOTAL:</span>
                  <span className="text-sm text-[#059669]">RM {calculatePaymentTotal()}</span>
                </div>
                {parseFloat(calculateCreditBalance()) !== 0 && (
                  <div className="flex justify-between mt-1 pt-1 border-t border-gray-300">
                    <span className="text-xs text-gray-600">Credit Balance:</span>
                    <span className={`text-xs ${parseFloat(calculateCreditBalance()) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {parseFloat(calculateCreditBalance()) > 0 ? '+' : ''}RM {calculateCreditBalance()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>


          <div className='flex justify-between border-t border-gray-200 pt-2 mt-auto'>
            <div className="mb-1 text-[10.5px] w-[70%]">
              <div className="mb-1">
                <p className="font-semibold">Alamat: Lot 4525 - 13- E, Kg Pantai Dalam, Off Jalan Klang Lama, 59200 Kuala Lumpur.</p>
                <p className="font-semibold">SSM NUMBER - 202503094849 (003716960 - M)</p>
              </div>
              
              <div>
                <p className="font-semibold">TERMS AND CONDITION</p>
                <ol className="list-decimal pl-5 pt-0 mb-0">
                  <li>SETIAP TEMPAHAN MESTILAH DITINGGALKAN CENGKERAM SEKURANG - KURANGNYA 30% DARIPADA JUMLAH HARGA.</li>
                  <li>HARGA AKAN MENGIKUT PASARAN SEMASA KECUALI CENGKEREMNYA MELEBIHI 75% DARIPADA HARGA.</li>
                  <li>SURAT INI HANYA SAH SEHINGGA 3 BULAN DARIPADA TARIKH BARANG TEMPAHAN YANG SIAP. SELEPAS ITU AKAN DIKIRA HILANG WANG CENGKERAM</li>
                </ol>
              </div>
            </div>
            <div className='w-[30%] flex justify-end items-end space-x-3'>
              {/* Signature Lines - bottom right using grid */}
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Signature</p>
              </div>
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Received by</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintTransaction;