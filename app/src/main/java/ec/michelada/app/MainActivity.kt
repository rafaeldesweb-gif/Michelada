package ec.michelada.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ArrowForward
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.ConfirmationNumber
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.EventAvailable
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material.icons.outlined.Wifi
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Divider
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import ec.michelada.app.data.MicheladaRepository
import ec.michelada.app.data.BusinessEntity

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val application = application as MicheladaApplication
        setContent { MicheladaTheme { MicheladaApp(application.repository) } }
    }
}

private enum class MainTab(val label: String, val icon: ImageVector) {
    HOME("Inicio", Icons.Outlined.Home),
    STORIES("Historias", Icons.Outlined.AutoStories),
    INTERNET("Internet", Icons.Outlined.Wifi),
    MESSAGES("Mensajes", Icons.Outlined.ChatBubbleOutline),
    PROFILE("Perfil", Icons.Outlined.PersonOutline),
}

private enum class UserRole(val label: String, val description: String) {
    USER("Visitante", "Explora, conversa y activa internet"),
    BUSINESS("Negocio", "Edita tu muro y recibe pedidos"),
    ADMIN("Administrador", "Vende planes, crea códigos y asigna ancho de banda"),
    SUPERADMIN("Superadmin", "Control total de la red local"),
}

internal val Coral = Color(0xFFFF5E3A)
internal val Turquoise = Color(0xFF00A8B5)
internal val Lime = Color(0xFF84CC16)
internal val Gold = Color(0xFFFFB703)
internal val Sand = Color(0xFFFFF9F2)
internal val Ink = Color(0xFF102A43)
internal val InkMuted = Color(0xFF5C7184)
internal val WhiteGlass = Color(0xFFFFFFFF).copy(alpha = 0.76f)

private data class LocalBusiness(
    val name: String,
    val category: String,
    val detail: String,
    val color: Color,
    val action: String,
    val id: String = "",
    val title: String = name,
    val description: String = detail,
    val address: String = "",
    val rating: Double? = null,
    val photoUrl: String? = null,
    val videoUrl: String? = null,
)

private val businesses = listOf(
    LocalBusiness("Hostería El Estero", "Hospedaje", "Habitaciones y desayuno", Coral, "Ver muro"),
    LocalBusiness("Sazón de la Abuela", "Almuerzos", "Menú del día desde $3,50", Turquoise, "Pedir"),
    LocalBusiness("La Esquina 24/7", "Abarrotes", "Delivery en el barrio", Lime, "Comprar"),
    LocalBusiness("Río Bonito Tours", "Turismo", "Paseos y reservas", Gold, "Reservar"),
)

@Composable
private fun MicheladaApp(repository: MicheladaRepository) {
    var hasEntered by rememberSaveable { mutableStateOf(false) }
    var selectedTab by rememberSaveable { mutableStateOf(MainTab.HOME) }
    var role by rememberSaveable { mutableStateOf(UserRole.USER) }
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val syncedBusinesses by repository.businesses.collectAsStateWithLifecycle(initialValue = emptyList())

    if (!hasEntered) {
        WelcomeScreen(repository = repository, onEnter = { demoRole ->
            hasEntered = true
            demoRole?.let { role = UserRole.valueOf(it) }
        })
        return
    }

    LaunchedEffect(Unit) { repository.syncFeed() }

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor = Sand,
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar(
                containerColor = Sand.copy(alpha = 0.96f),
                tonalElevation = 0.dp,
            ) {
                MainTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = selectedTab == tab,
                        onClick = { selectedTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label, fontSize = 11.sp) },
                    )
                }
            }
        },
    ) { padding ->
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            color = Sand,
        ) {
            when (selectedTab) {
                MainTab.HOME -> HomeScreen(role, syncedBusinesses.map { it.toLocalBusiness() }, onAction = { message ->
                    scope.launch { snackbarHostState.showSnackbar(message) }
                })
                MainTab.STORIES -> StoriesScreen()
                MainTab.INTERNET -> InternetScreen(onAction = { message ->
                    scope.launch { snackbarHostState.showSnackbar(message) }
                })
                MainTab.MESSAGES -> MessagesScreen(onAction = { message ->
                    scope.launch { snackbarHostState.showSnackbar(message) }
                })
                MainTab.PROFILE -> ProfileScreen(
                    role = role,
                    onRoleChange = { role = it },
                    onAction = { message -> scope.launch { snackbarHostState.showSnackbar(message) } },
                )
            }
        }
    }
}

@Composable
private fun WelcomeScreen(repository: MicheladaRepository, onEnter: (String?) -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var accepted by rememberSaveable { mutableStateOf(false) }
    var isLoginMode by rememberSaveable { mutableStateOf(false) }
    var isBusy by rememberSaveable { mutableStateOf(false) }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(Sand, Color(0xFFFFE6D7), Sand)),
            )
            .safeDrawingPadding()
            .padding(horizontal = 24.dp, vertical = 28.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(46.dp).clip(RoundedCornerShape(15.dp)).background(Coral), contentAlignment = Alignment.Center) {
                    Text("M", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.Black)
                }
                Spacer(Modifier.width(10.dp))
                Text("Michelada", fontSize = 24.sp, fontWeight = FontWeight.Black, color = Ink)
            }
            Spacer(Modifier.height(18.dp))
            Text("Tu pueblo,\nen una sola red.", fontSize = 42.sp, lineHeight = 43.sp, fontWeight = FontWeight.Black, color = Ink)
            Text("Conéctate gratis a la revista local, descubre negocios y activa internet cuando lo necesites.", color = InkMuted, fontSize = 17.sp, lineHeight = 24.sp)
            Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.72f))) {
                Row(Modifier.padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Wifi, null, tint = Turquoise, modifier = Modifier.size(28.dp))
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text("Red local disponible", fontWeight = FontWeight.Bold)
                        Text("5 GHz · Revista sin consumo", color = InkMuted, fontSize = 13.sp)
                    }
                }
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (!isLoginMode) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("¿Cómo te llamamos?") },
                    placeholder = { Text("Tu nombre") },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                )
            }
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Correo electrónico") },
                placeholder = { Text("tu@correo.com") },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
            )
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Contraseña") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                shape = RoundedCornerShape(16.dp),
            )
            if (!isLoginMode) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = accepted, onCheckedChange = { accepted = it })
                    Text("Acepto las políticas de uso de red y privacidad de Ecuador.", color = InkMuted, fontSize = 12.sp, lineHeight = 17.sp)
                }
            }
            if (error != null) Text(error!!, color = Coral, fontSize = 12.sp)
            Button(
                onClick = {
                    scope.launch {
                        isBusy = true
                        error = null
                        if (isLoginMode) {
                            val login = repository.login(email, password, "android-local")
                            if (login.isSuccess) onEnter(null) else error = login.exceptionOrNull()?.message ?: "No se pudo iniciar sesión"
                        } else {
                            val registration = repository.register(name, email, password)
                            if (registration.isSuccess) {
                                val login = repository.login(email, password, "android-local")
                                if (login.isSuccess) onEnter(null) else error = login.exceptionOrNull()?.message ?: "No se pudo iniciar sesión"
                            } else {
                                error = registration.exceptionOrNull()?.message ?: "No se pudo crear la cuenta"
                            }
                        }
                        isBusy = false
                    }
                },
                enabled = (isLoginMode || (name.isNotBlank() && accepted)) && email.contains("@") && password.length >= 8 && !isBusy,
                modifier = Modifier.fillMaxWidth().height(54.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Coral),
                shape = RoundedCornerShape(16.dp),
            ) { Text(if (isBusy) "Conectando…" else if (isLoginMode) "Entrar a Michelada" else "Crear cuenta y entrar", fontSize = 16.sp, fontWeight = FontWeight.Bold) }
            TextButton(onClick = { isLoginMode = !isLoginMode; error = null }, modifier = Modifier.fillMaxWidth()) {
                Text(if (isLoginMode) "Crear una cuenta nueva" else "Ya tengo una cuenta", color = Coral)
            }
            TextButton(onClick = { onEnter(null) }, modifier = Modifier.fillMaxWidth()) { Text("Explorar sin cuenta", color = Turquoise) }
            Text("Acceso de demostración", color = InkMuted, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                UserRole.entries.forEach { demoRole ->
                    AssistChip(
                        onClick = {
                            scope.launch {
                                isBusy = true
                                val result = repository.demoAccess(demoRole.name)
                                if (result.isSuccess) onEnter(demoRole.name) else error = result.exceptionOrNull()?.message ?: "El acceso demo está desactivado"
                                isBusy = false
                            }
                        },
                        label = { Text(demoRole.label, fontSize = 11.sp) },
                    )
                }
            }
            Text("Puedes navegar la revista sin comprar internet.", modifier = Modifier.fillMaxWidth(), color = InkMuted, fontSize = 12.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        }
    }
}

@Composable
private fun HomeScreen(role: UserRole, syncedBusinesses: List<LocalBusiness>, onAction: (String) -> Unit) {
    var selectedCategory by rememberSaveable { mutableStateOf("Todo") }
    val visibleBusinesses = if (syncedBusinesses.isEmpty()) businesses else syncedBusinesses
    val availableCategories = listOf("Todo") + visibleBusinesses.map { it.category }.distinct()
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Buenas tardes", color = InkMuted, fontSize = 14.sp)
                    Text("Michelada", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Black)
                }
                NetworkPill()
            }
        }
        item { HeroCard(onAction) }
        item {
            SectionHeading("Historias cerca de ti", "Ver todas")
            Spacer(Modifier.height(10.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                item { StoryBubble("El Estero", Coral, "2 h") }
                item { StoryBubble("Sazón", Turquoise, "8 h") }
                item { StoryBubble("Río Bonito", Gold, "12 h") }
                item { StoryBubble("Tú", Lime, "Añadir", isAdd = true) }
            }
        }
        item {
            Text("Descubre lo que pasa hoy", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(10.dp))
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                availableCategories.forEach { category ->
                    AssistChip(
                        onClick = { selectedCategory = category },
                        label = { Text(category) },
                        leadingIcon = if (selectedCategory == category) {
                            { Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(16.dp)) }
                        } else null,
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = if (selectedCategory == category) Coral else WhiteGlass,
                            labelColor = if (selectedCategory == category) Color.White else Ink,
                            leadingIconContentColor = Color.White,
                        ),
                        border = null,
                    )
                }
            }
        }
        items(visibleBusinesses.filter { selectedCategory == "Todo" || it.category == selectedCategory || (selectedCategory == "Comidas" && it.category == "Almuerzos") }) { business ->
            BusinessCard(business, onAction)
        }
        item { RoleBanner(role, onAction) }
    }
}

@Composable
private fun HeroCard(onAction: (String) -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(28.dp),
        colors = CardDefaults.cardColors(containerColor = Color.Transparent),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.linearGradient(listOf(Coral, Color(0xFFFF8B4D), Gold)),
                    RoundedCornerShape(28.dp),
                )
                .padding(22.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Wifi, null, tint = Color.White, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("RED LOCAL ACTIVA", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                }
                Text("Todo lo bueno\nestá más cerca.", color = Color.White, fontSize = 30.sp, lineHeight = 32.sp, fontWeight = FontWeight.Black)
                Text("Explora negocios, compra internet y conversa sin salir de tu comunidad.", color = Color.White.copy(alpha = 0.9f), fontSize = 15.sp)
                Button(
                    onClick = { onAction("Revista actualizada desde la red local") },
                    colors = ButtonDefaults.buttonColors(containerColor = Ink),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Text("Explorar la revista", color = Color.White, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(8.dp))
                    Icon(Icons.Outlined.ArrowForward, null)
                }
            }
        }
    }
}

@Composable
private fun NetworkPill() {
    Row(
        modifier = Modifier
            .clip(CircleShape)
            .background(Lime.copy(alpha = 0.2f))
            .border(1.dp, Lime.copy(alpha = 0.5f), CircleShape)
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(Lime))
        Spacer(Modifier.width(6.dp))
        Text("5 GHz", color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun StoryBubble(name: String, color: Color, time: String, isAdd: Boolean = false) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(72.dp)) {
        Box(
            modifier = Modifier
                .size(62.dp)
                .border(3.dp, color, CircleShape)
                .padding(4.dp)
                .clip(CircleShape)
                .background(if (isAdd) WhiteGlass else color.copy(alpha = 0.24f)),
            contentAlignment = Alignment.Center,
        ) {
            if (isAdd) Icon(Icons.Outlined.Add, null, tint = Ink, modifier = Modifier.size(28.dp))
            else Text(name.take(1), fontSize = 24.sp, fontWeight = FontWeight.Black, color = color)
        }
        Spacer(Modifier.height(5.dp))
        Text(name, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        Text(time, color = InkMuted, fontSize = 10.sp)
    }
}

@Composable
private fun SectionHeading(title: String, action: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        TextButton(onClick = {}) { Text(action, color = Coral, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun BusinessCard(business: LocalBusiness, onAction: (String) -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = WhiteGlass),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
    ) {
        Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier.size(70.dp).clip(RoundedCornerShape(18.dp)).background(business.color.copy(alpha = 0.22f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Outlined.Storefront, null, tint = business.color, modifier = Modifier.size(30.dp))
            }
            Spacer(Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(business.title, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text(business.category, color = business.color, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(business.description, color = InkMuted, fontSize = 13.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (business.address.isNotBlank()) Text("⌖ ${business.address}", color = InkMuted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                business.rating?.let { Text("★ ${"%.1f".format(it)}", color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Bold) }
            }
            IconButton(onClick = { onAction("Abriendo ${business.name}") }) {
                Icon(Icons.Outlined.ChevronRight, "Abrir ${business.name}", tint = Ink)
            }
        }
    }
}

private fun BusinessEntity.toLocalBusiness() = LocalBusiness(
    id = id,
    name = name,
    category = category,
    detail = detail,
    color = runCatching { Color(android.graphics.Color.parseColor(color)) }.getOrDefault(Coral),
    action = action,
    title = title ?: name,
    description = description ?: detail,
    address = address.orEmpty(),
    rating = rating,
    photoUrl = photoUrl,
    videoUrl = videoUrl,
)

@Composable
private fun RoleBanner(role: UserRole, onAction: (String) -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = Turquoise.copy(alpha = 0.12f)),
        shape = RoundedCornerShape(22.dp),
    ) {
        Row(modifier = Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Outlined.PersonOutline, null, tint = Turquoise, modifier = Modifier.size(28.dp))
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text("Sesión ${role.label}", fontWeight = FontWeight.Bold)
                Text(role.description, color = InkMuted, fontSize = 12.sp)
            }
            TextButton(onClick = { onAction("Cambia de rol desde Perfil") }) { Text("Ver", color = Turquoise) }
        }
    }
}

@Composable
private fun StoriesScreen() {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            ScreenTitle("Historias", "Momentos y ofertas que desaparecen en 24 horas.")
        }
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = Ink),
            ) {
                Row(modifier = Modifier.padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(56.dp).clip(CircleShape).background(Gold), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Add, null, tint = Ink, modifier = Modifier.size(30.dp))
                    }
                    Spacer(Modifier.width(14.dp))
                    Column {
                        Text("Comparte algo del barrio", color = Color.White, fontWeight = FontWeight.Bold)
                        Text("Foto, video o una oferta rápida", color = Color.White.copy(alpha = 0.7f), fontSize = 13.sp)
                    }
                }
            }
        }
        items(listOf("Sazón de la Abuela", "Hostería El Estero", "Río Bonito Tours")) { name ->
            StoryRow(name)
        }
    }
}

@Composable
private fun StoryRow(name: String) {
    Row(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(WhiteGlass).padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(58.dp).clip(CircleShape).background(Turquoise.copy(alpha = 0.25f)), contentAlignment = Alignment.Center) {
            Text(name.take(1), color = Turquoise, fontSize = 22.sp, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.width(14.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(name, fontWeight = FontWeight.Bold)
            Text("Nueva historia disponible", color = InkMuted, fontSize = 13.sp)
        }
        Text("8 h", color = InkMuted, fontSize = 12.sp)
    }
}

@Composable
private fun InternetScreen(onAction: (String) -> Unit) {
    var code by rememberSaveable { mutableStateOf("") }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item { ScreenTitle("Internet local", "Activa datos por megas o por tiempo. Paga en USD.") }
        item {
            Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = Ink)) {
                Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.Wifi, null, tint = Lime, modifier = Modifier.size(22.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Tu conexión actual", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                    Text("Revista gratis · Internet externo no activo", color = Color.White.copy(alpha = 0.75f), fontSize = 13.sp)
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text("0 MB", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Black)
                        Spacer(Modifier.width(8.dp))
                        Text("disponibles", color = Color.White.copy(alpha = 0.65f), fontSize = 13.sp, modifier = Modifier.padding(bottom = 5.dp))
                    }
                }
            }
        }
        item { Text("Elige tu plan", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
        items(listOf(
            Triple("Pase del día", "$1,00", "1 Giga"),
            Triple("Fin de semana", "$2,50", "3 Gigas"),
            Triple("Semanal", "$5,00", "10 Gigas"),
            Triple("Mes completo", "$15,00", "40 Gigas"),
        )) { plan ->
            PlanCard(plan.first, plan.second, plan.third, onAction)
        }
        item {
            Card(shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = WhiteGlass)) {
                Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.ConfirmationNumber, null, tint = Coral)
                        Spacer(Modifier.width(8.dp))
                        Text("¿Tienes un código de oficina?", fontWeight = FontWeight.Bold)
                    }
                    OutlinedTextField(
                        value = code,
                        onValueChange = { code = it.uppercase() },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("MIC-0000") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                    )
                    Button(
                        onClick = { onAction(if (code.isBlank()) "Escribe tu código para canjearlo" else "Código enviado para validación local") },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Coral),
                        shape = RoundedCornerShape(14.dp),
                    ) { Text("Canjear código", fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
}

@Composable
private fun PlanCard(name: String, price: String, data: String, onAction: (String) -> Unit) {
    Card(shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = WhiteGlass)) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(48.dp).clip(RoundedCornerShape(15.dp)).background(Gold.copy(alpha = 0.22f)), contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.AccessTime, null, tint = Gold)
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(name, fontWeight = FontWeight.Bold)
                Text("Conexión prioritaria en red local", color = InkMuted, fontSize = 12.sp)
                Text(data, color = Turquoise, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(price, color = Coral, fontSize = 18.sp, fontWeight = FontWeight.Black)
                TextButton(contentPadding = PaddingValues(0.dp), onClick = { onAction("El pago de $name quedará conectado a PayPal") }) { Text("Elegir", color = Coral) }
            }
        }
    }
}

@Composable
private fun MessagesScreen(onAction: (String) -> Unit) {
    var message by rememberSaveable { mutableStateOf("") }
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        ScreenTitle("Mensajes", "Conversaciones gratuitas dentro de la red local.")
        MessageRow("Sazón de la Abuela", "¿Te guardamos un almuerzo?", "Ahora", Turquoise)
        MessageRow("Hostería El Estero", "Tu reserva está confirmada", "Ayer", Coral)
        MessageRow("Río Bonito Tours", "Nuevo paseo disponible", "Ayer", Gold)
        Spacer(Modifier.weight(1f))
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = message,
                onValueChange = { message = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text("Escribe un mensaje") },
                singleLine = true,
                shape = RoundedCornerShape(18.dp),
            )
            Spacer(Modifier.width(8.dp))
            IconButton(
                onClick = { onAction(if (message.isBlank()) "Escribe un mensaje primero" else "Mensaje enviado en la red local"); message = "" },
                modifier = Modifier.size(52.dp).clip(CircleShape).background(Coral),
            ) { Icon(Icons.Outlined.Send, "Enviar mensaje", tint = Color.White) }
        }
    }
}

@Composable
private fun MessageRow(name: String, preview: String, time: String, color: Color) {
    Row(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(WhiteGlass).padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(50.dp).clip(CircleShape).background(color.copy(alpha = 0.2f)), contentAlignment = Alignment.Center) {
            Text(name.take(1), color = color, fontSize = 20.sp, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(name, fontWeight = FontWeight.Bold)
            Text(preview, color = InkMuted, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text(time, color = InkMuted, fontSize = 11.sp)
    }
}

@Composable
private fun ProfileScreen(role: UserRole, onRoleChange: (UserRole) -> Unit, onAction: (String) -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        ScreenTitle("Tu perfil", "Una cuenta para moverte por toda la comunidad.")
        Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = WhiteGlass)) {
            Row(Modifier.padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(62.dp).clip(CircleShape).background(Coral.copy(alpha = 0.2f)), contentAlignment = Alignment.Center) {
                    Text("M", color = Coral, fontSize = 28.sp, fontWeight = FontWeight.Black)
                }
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text("Visitante Michelada", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                    Text("Sesión local · ${role.label}", color = InkMuted, fontSize = 13.sp)
                }
                Icon(Icons.Outlined.Settings, "Configuración", tint = InkMuted)
            }
        }
        Text("Cambiar vista de demostración", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        UserRole.entries.forEach { option ->
            RoleOption(option, selected = option == role, onClick = { onRoleChange(option) })
        }
        when (role) {
            UserRole.BUSINESS -> BusinessRolePanel()
            UserRole.ADMIN -> OfficeRolePanel()
            UserRole.SUPERADMIN -> SuperadminRolePanel()
            UserRole.USER -> Unit
        }
        if (role == UserRole.ADMIN || role == UserRole.SUPERADMIN || role == UserRole.BUSINESS) {
            Button(
                onClick = { onAction("Panel de ${role.label} preparado para conectar") },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = Ink),
                shape = RoundedCornerShape(14.dp),
            ) {
                Icon(if (role == UserRole.BUSINESS) Icons.Outlined.Storefront else Icons.Outlined.Dashboard, null)
                Spacer(Modifier.width(8.dp))
                Text("Abrir panel de ${role.label}")
            }
        }
        Divider(color = Ink.copy(alpha = 0.1f))
        Text("Privacidad y permisos", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text("Michelada solicitará cámara, micrófono o ubicación únicamente cuando actives esa función. La sincronización seguirá disponible con la red local.", color = InkMuted, fontSize = 13.sp, lineHeight = 19.sp)
        OutlinedButton(onClick = { onAction("Políticas preparadas para la fase legal") }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp)) {
            Text("Ver políticas de Ecuador")
        }
    }
}

@Composable
private fun BusinessRolePanel() {
    RolePanel(
        title = "Editor de muro",
        color = Turquoise,
        rows = listOf(
            "Plan actual" to "Brisa · 8 fotos · 2 banners",
            "Próximo paso" to "Completar ubicación GPS",
            "Actividad" to "3 reservas pendientes",
        ),
    )
}

@Composable
private fun OfficeRolePanel() {
    RolePanel(
        title = "Oficina Michelada",
        color = Gold,
        rows = listOf(
            "Estado de red" to "Activa · 5 GHz",
            "Caja de hoy" to "$42,50 en efectivo",
            "Acción rápida" to "Emitir código Wi-Fi",
        ),
    )
}

@Composable
private fun SuperadminRolePanel() {
    RolePanel(
        title = "Centro de mando",
        color = Coral,
        rows = listOf(
            "Sesiones activas" to "24 visitantes · 6 negocios",
            "Tráfico local" to "68% de capacidad",
            "Sincronización" to "Room · Supabase · PC local",
        ),
    )
}

@Composable
private fun RolePanel(title: String, color: Color, rows: List<Pair<String, String>>) {
    Card(shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = color.copy(alpha = 0.1f))) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
            Text(title, color = color, fontWeight = FontWeight.Bold)
            rows.forEach { (label, value) ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(label, color = InkMuted, fontSize = 12.sp, modifier = Modifier.weight(0.9f))
                    Text(value, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1.1f))
                }
            }
        }
    }
}

@Composable
private fun RoleOption(option: UserRole, selected: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(if (selected) Coral.copy(alpha = 0.12f) else WhiteGlass)
            .border(1.dp, if (selected) Coral else Color.Transparent, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(if (option == UserRole.BUSINESS) Icons.Outlined.Storefront else Icons.Outlined.PersonOutline, null, tint = if (selected) Coral else InkMuted)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(option.label, fontWeight = FontWeight.Bold)
            Text(option.description, color = InkMuted, fontSize = 12.sp)
        }
        if (selected) Icon(Icons.Outlined.CheckCircle, null, tint = Coral)
    }
}

@Composable
private fun ScreenTitle(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(title, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black)
        Text(subtitle, color = InkMuted, fontSize = 14.sp, lineHeight = 19.sp)
    }
}

