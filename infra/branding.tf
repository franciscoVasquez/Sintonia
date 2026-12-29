# Diseño del login de Cognito (managed login) con la paleta de la app (src/index.css).
# Solo se definen los valores que cambian; el resto los pone Cognito. Colores en RRGGBBAA.
locals {
  c = {
    bg     = "1a0f14ff" # --bg
    bg2    = "24151cff" # --bg2
    card   = "2d1a23ff" # --card
    line   = "4a2c3aff" # --line
    text   = "f6e9ecff" # --text
    muted  = "c9aeb6ff" # --muted
    gold   = "e8b06aff" # --gold
    rose   = "d9546eff" # --rose
    err    = "ff8a9bff" # .err
    errBg  = "3a1620ff"
    ok     = "7fbf8eff" # --ok
    okBg   = "1b2a1fff"
    warnBg = "2e2213ff"
    white  = "ffffffff"
  }

  branding_settings = {
    categories = {
      global = {
        colorSchemeMode = "DARK"
        pageHeader      = { enabled = false }
        pageFooter      = { enabled = false }
        spacingDensity  = "REGULAR"
      }
      form = {
        displayGraphics = true
        location        = { horizontal = "CENTER", vertical = "CENTER" }
      }
    }

    componentClasses = {
      buttons    = { borderRadius = 12 }
      divider    = { darkMode = { borderColor = local.c.line } }
      focusState = { darkMode = { borderColor = local.c.gold } }
      input = {
        borderRadius = 12
        darkMode = {
          defaults         = { backgroundColor = local.c.bg2, borderColor = local.c.line }
          placeholderColor = local.c.muted
        }
      }
      inputDescription = { darkMode = { textColor = local.c.muted } }
      inputLabel       = { darkMode = { textColor = local.c.text } }
      link = {
        darkMode = {
          defaults = { textColor = local.c.gold }
          hover    = { textColor = local.c.rose }
        }
      }
      optionControls = {
        darkMode = {
          defaults = { backgroundColor = local.c.bg2, borderColor = local.c.line }
          selected = { backgroundColor = local.c.rose, foregroundColor = local.c.white }
        }
      }
      statusIndicator = {
        darkMode = {
          error   = { backgroundColor = local.c.errBg, borderColor = local.c.err, indicatorColor = local.c.err }
          success = { backgroundColor = local.c.okBg, borderColor = local.c.ok, indicatorColor = local.c.ok }
          warning = { backgroundColor = local.c.warnBg, borderColor = local.c.gold, indicatorColor = local.c.gold }
        }
      }
    }

    components = {
      alert = {
        borderRadius = 12
        darkMode     = { error = { backgroundColor = local.c.errBg, borderColor = local.c.err } }
      }
      favicon = { enabledTypes = ["SVG"] }
      form = {
        backgroundImage = { enabled = false }
        borderRadius    = 18
        darkMode        = { backgroundColor = local.c.card, borderColor = local.c.line }
        logo            = { enabled = true, formInclusion = "IN", location = "CENTER", position = "TOP" }
      }
      pageBackground = {
        image    = { enabled = false }
        darkMode = { color = local.c.bg }
      }
      pageText = {
        darkMode = { headingColor = local.c.gold, bodyColor = local.c.text, descriptionColor = local.c.muted }
      }
      primaryButton = {
        darkMode = {
          # En modo oscuro Cognito pinta el texto del botón casi negro e ignora textColor;
          # con texto oscuro se lee mejor sobre --rose que sobre los rosas más oscuros.
          defaults = { backgroundColor = local.c.rose, textColor = local.c.white }
          hover    = { backgroundColor = local.c.gold, textColor = local.c.white }
          active   = { backgroundColor = local.c.gold, textColor = local.c.white }
          disabled = { backgroundColor = local.c.line, borderColor = local.c.line }
        }
      }
      secondaryButton = {
        darkMode = {
          defaults = { backgroundColor = local.c.bg2, borderColor = local.c.line, textColor = local.c.text }
          hover    = { backgroundColor = local.c.card, borderColor = local.c.gold, textColor = local.c.gold }
          active   = { backgroundColor = local.c.card, borderColor = local.c.gold, textColor = local.c.gold }
        }
      }
    }
  }
}

resource "aws_cognito_managed_login_branding" "web" {
  user_pool_id = aws_cognito_user_pool.main.id
  client_id    = aws_cognito_user_pool_client.web.id

  settings = jsonencode(local.branding_settings)

  asset {
    category   = "FORM_LOGO"
    color_mode = "DARK"
    extension  = "SVG"
    bytes      = filebase64("${path.module}/assets/logo.svg")
  }

  asset {
    category   = "FAVICON_SVG"
    color_mode = "DARK"
    extension  = "SVG"
    bytes      = filebase64("${path.module}/assets/favicon.svg")
  }

  depends_on = [aws_cognito_user_pool_domain.main]
}
