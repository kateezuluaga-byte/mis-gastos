// Categorías iniciales. "strong" gana sobre cualquier otra palabra de la frase
// ("uber cejas" es transporte); "words" se busca en el orden en que se escribió.
// Las 8 primeras tienen color propio en la dona; las demás se agrupan como "Resto".
export const DEFAULT_CATEGORIES = [
  { id: 'apartamento', name: 'Apartamento', icon: 'house', strong: 'arriendo epm hogar', words: 'apto apartamento casa administracion luz agua gas energia internet wifi servicios acueducto mercado supermercado merca mercaz exito carulla jumbo d1 ara euro vaquita olimpica makro pricesmart fruver frutas fruta verduras carne pollo pescado huevos leche queso arroz aguacates pan panes jamon piña granola aseo detergente ferreteria homecenter ikea mueble muebles aspiradora licuadora lavadora sarten vivero jarra jarron plomero electricista reparacion' },
  { id: 'transporte', name: 'Transporte', icon: 'car', strong: 'uber ubers didi cabify indrive taxi metro civica peaje peajes parqueadero transporte', words: 'bus pasaje pasajes gasolina tanqueada tanqueo soat moto carro domicilio' },
  { id: 'salidas', name: 'Salidas y viajes', icon: 'utensils', words: 'salida salidas paseo almuerzo almuerzos desayuno cena comida brunch onces restaurante cafe cafes cafetin tinto capuchino hamburguesa hamburguesas pizza perro sushi salchipapas salchipapa empanada empanadas arepa arepas helado helados postre torta pastel chai panini chocolates burger migueria percimon frisby kfc kokoriko mcdonalds creppes crepes starbucks pergamino juan rappi ifood cerveza cervezas tequila trago tragos bar rumba fiesta cine teatro concierto boleta boletas hotel airbnb vuelo vuelos tiquete tiquetes viaje viajes avianca latam wingo maleta hospedaje' },
  { id: 'bienestar', name: 'Bienestar', icon: 'heart-pulse', strong: 'psicologa psicologo dermatologo dermatologa ginecologo ginecologa deportologo terapia ecografia', words: 'gym gimnasio club entreno natacion piscina apnea yoga fisio odontologo dentista examen examenes laser farmacia drogueria farmatodo pasteur cruz hierro medicina medicinas medicamento medicamentos pastillas vitamina vitaminas creatina proteina magnesio omega fibra calcio kefir estudio curso cursos libro libros platzi udemy universidad clase clases matricula' },
  { id: 'seguridad', name: 'Seguridad social', icon: 'shield-check', strong: 'pila prepagada planilla coomeva', words: 'eps pension cita citas medico medica copago' },
  { id: 'ropa', name: 'Ropa', icon: 'shirt', words: 'ropa shein temu zara koaj mattelsa zapatos tenis tennis camisa camiseta blusa blusas buso chaqueta top jean jeans pantalon vestido falda medias correa bolso collar aretas aretes calzones cucos brasier pijama' },
  { id: 'regalos', name: 'Regalos', icon: 'gift', strong: 'regalo regalos', words: 'cumple cumpleaños detalle flores aguinaldo donacion' },
  { id: 'personales', name: 'Elementos personales', icon: 'sparkles', words: 'cejas uñas manicure pedicure peluqueria cabello corte pelo depilacion spa shampoo acondicionador crema cremas jabon gel cosmeticos maquillaje pestañina brillo labial esmalte esmaltes perfume perfumes desodorante chapstick esika natura' },
  { id: 'plataformas', name: 'Plataformas', icon: 'smartphone', strong: 'netflix spotify disney icloud nube prime suscripcion membresia', words: 'hbo max youtube apple adobe google chatgpt claude espacio plan cel celular tigo claro movistar wom manejo tarjeta' },
  { id: 'ahorro', name: 'Ahorro', icon: 'piggy-bank', strong: 'ahorro ahorros inversion inversiones', words: 'cdt btc bitcoin voo fiducuenta comision' },
  { id: 'trabajo', name: 'Trabajo', icon: 'briefcase', words: 'oficina trabajo empresa' },
  { id: 'otros', name: 'Otros', icon: 'shapes', words: '' },
  { id: 'ingreso', name: 'Ingresos', icon: 'wallet', income: true, strong: 'sueldo salario nomina quincena honorarios', words: 'ingreso ingresos reembolso prima cesantias asesoria asesorias rendimientos' },
];

export const FALLBACK = 'otros';
export const INCOME = 'ingreso';
