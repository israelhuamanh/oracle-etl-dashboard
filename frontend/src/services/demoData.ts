export const SAMPLE_ORACLE_CSV_FILENAME = 'oracle_cloud_export_ejemplo.csv'

export const SAMPLE_ORACLE_CSV_CONTENT = `ID_TRANSACCION,FECHA_EMISION,AREA,CENTRO_COSTO,PROVEEDOR,DESCRIPCION,ESTADO,MONEDA,MONTO_NETO,IGV,MONTO_TOTAL,USUARIO_CREA
OC-2026-0001,2026-11-02 09:15:00,Logistica,CC-101,TechSupply SAC,Compra de teclados mecanicos y mouse,APROBADO,PEN,1850.00,333.00,2183.00,jrodriguez
OC-2026-0002,2026-11-03 14:40:00,TI,CC-204,CloudPeru EIRL,Renovacion mensual de licencias SaaS,APROBADO,USD,420.50,75.69,496.19,mperez
OC-2026-0003,2026-11-04 11:05:00,Operaciones,CC-305,Insumos Industriales SA,Cajas de carton embalaje lote 4,PENDIENTE,PEN,960.00,172.80,1132.80,lcastro
OC-2026-0004,2026-11-05 16:22:00,TI,CC-204,Servicios Digitales SAC,Mantenimiento preventivo servidores,APROBADO,PEN,3200.00,576.00,3776.00,mperez
OC-2026-0004,2026-11-05 16:22:00,TI,CC-204,Servicios Digitales SAC,Mantenimiento preventivo servidores,APROBADO,PEN,3200.00,576.00,3776.00,mperez
OC-2026-0005,2026-11-06 08:50:00,RRHH,CC-102,CapacitaPro Peru,Taller de liderazgo agil,APROBADO,PEN,1500.00,270.00,1770.00,asalazar
OC-2026-0006,2026-11-08 17:10:00,Logistica,,Transportes Rapidos SRL,Flete Lima - Arequipa,EN_REVISION,PEN,780.00,140.40,920.40,jrodriguez
OC-2026-0007,2026-11-10 10:00:00,Marketing,CC-401,Imprenta Grafica Lima,Material POP para evento anual,APROBADO,PEN,2450.00,441.00,2891.00,cgomez
OC-2026-0008,2026-11-12 13:30:00,Operaciones,CC-305,Seguridad Industrial SAC,Equipos de proteccion personal EPP,APROBADO,PEN,1120.00,201.60,1321.60,lcastro
OC-2026-0009,2026-11-14 09:45:00,TI,CC-204,CloudPeru EIRL,Almacenamiento extra backup nube,ANULADO,USD,150.00,27.00,177.00,mperez
OC-2026-0010,2026-11-15 15:18:00,Finanzas,CC-100,Estudio Contable Norte,Auditoria tributaria trimestre 4,APROBADO,PEN,4500.00,810.00,5310.00,rvaldez
OC-2026-0011,2026-11-18 10:20:00,Logistica,CC-101,TechSupply SAC,Reposicion de toners impresora,APROBADO,PEN,640.00,115.20,755.20,jrodriguez
OC-2026-0012,2026-11-20 12:00:00,Marketing,CC-401,Agencia Creativa Sur,Campana digital cierre de ano,PENDIENTE,USD,890.00,160.20,1050.20,cgomez
OC-2026-0013,2026-11-22 09:12:00,RRHH,CC-102,SaludOcupacional Peru,Examenes medicos periodicos,APROBADO,PEN,2100.00,378.00,2478.00,asalazar
OC-2026-0014,2026-11-25 16:40:00,Operaciones,CC-305,Insumos Industriales SA,Cintas de embalaje x 100 unid,APROBADO,PEN,380.00,68.40,448.40,lcastro
OC-2026-0015,2026-11-28 11:55:00,TI,CC-204,,Compra de cableado UTP Cat6,EN_REVISION,PEN,520.00,93.60,613.60,mperez
OC-2026-0016,2026-12-01 08:30:00,Logistica,CC-101,Transportes Rapidos SRL,Flete Lima - Trujillo,APROBADO,PEN,650.00,117.00,767.00,jrodriguez
OC-2026-0017,2026-12-03 14:15:00,Finanzas,CC-100,Seguros Global Peru,Poliza multiriesgo oficina,APROBADO,USD,1250.00,225.00,1475.00,rvaldez
OC-2026-0018,2026-12-05 10:05:00,TI,CC-204,CloudPeru EIRL,Renovacion mensual de licencias SaaS,APROBADO,USD,420.50,75.69,496.19,mperez
OC-2026-0019,2026-12-08 17:45:00,Operaciones,CC-305,Maquinarias del Centro,Repuesto faja transportadora,PENDIENTE,PEN,1890.00,340.20,2230.20,lcastro
`

export function buildSampleCsvFile(): File {
  const bomContent = `\uFEFF${SAMPLE_ORACLE_CSV_CONTENT}`
  return new File([bomContent], SAMPLE_ORACLE_CSV_FILENAME, {
    type: 'text/csv;charset=utf-8;',
  })
}

export function downloadSampleCsvFile(): void {
  const bomContent = `\uFEFF${SAMPLE_ORACLE_CSV_CONTENT}`
  const blob = new Blob([bomContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = SAMPLE_ORACLE_CSV_FILENAME
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
